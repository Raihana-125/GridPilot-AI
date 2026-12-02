
import ast
import sys
from pathlib import Path
from datetime import datetime, timezone, timedelta
from decimal import Decimal
from typing import Optional

import pandas as pd

from sqlalchemy.orm import Session

from app.models.user_ev_session import UserEVSession
from app.models.site_configuration import SiteConfiguration
from app.models.electricity_tariff import ElectricityTariff
from app.models.schedule_run import ScheduleRun
from app.models.scheduled_allocation import ScheduledAllocation
from app.models.forecast_result import ForecastResult
from app.models.evaluation_metrics import EvaluationMetrics


from app.services.historical_dataset_service import load_historical_dataset

from model_engine.demand_forecaster import DemandForecaster
from model_engine.optimization_engine import run_ev_optimization
from model_engine.baselines import BaselineScheduler
from model_engine.evaluation_metrics import (
    EvaluationMetrics as ModelEvaluationMetrics
)
from model_engine.input_validator import InputValidator



# ---------------------------------------------------------
# HELPERS
# ---------------------------------------------------------

def _as_decimal(value, default="0"):
    if value is None:
        return Decimal(default)
    return Decimal(str(value))


def _to_naive_datetime(value):
    """
    ScheduledAllocation uses DateTime without timezone.
    Convert timezone-aware timestamps to UTC-naive for storage.
    """
    if value is None:
        return None

    ts = pd.Timestamp(value)

    if ts.tzinfo is not None:
        ts = ts.tz_convert("UTC").tz_localize(None)

    return ts.to_pydatetime()


def _safe_json(value):
    """
    Convert pandas/numpy/datetime values into JSON-compatible values.
    """
    if value is None:
        return None

    if isinstance(value, dict):
        return {
            str(k): _safe_json(v)
            for k, v in value.items()
        }

    if isinstance(value, (list, tuple)):
        return [_safe_json(v) for v in value]

    if isinstance(value, (datetime, pd.Timestamp)):
        return value.isoformat()

    if isinstance(value, Decimal):
        return float(value)

    try:
        if pd.isna(value):
            return None
    except (TypeError, ValueError):
        pass

    if hasattr(value, "item"):
        try:
            return value.item()
        except Exception:
            pass

    return value


# ---------------------------------------------------------
# PROJECT CONFIGURATION
# ---------------------------------------------------------

def get_active_site_configuration(db: Session, project_id: int):

    config = db.query(SiteConfiguration).filter(
        SiteConfiguration.project_id == project_id,
        SiteConfiguration.is_active.is_(True),
    ).order_by(
        SiteConfiguration.site_configuration_id.desc()
    ).first()

    if config is None:
        raise ValueError(
            "No active SiteConfiguration found for this project."
        )

    site_limit = float(config.max_site_power_kw)

    if config.max_grid_import_kw is not None:
        site_limit = min(
            site_limit,
            float(config.max_grid_import_kw)
        )

    if site_limit <= 0:
        raise ValueError(
            "Site power limit must be greater than zero."
        )

    slot_hours = float(config.time_slot_minutes) / 60.0

    if slot_hours <= 0:
        raise ValueError(
            "time_slot_minutes must be greater than zero."
        )

    return config, site_limit, slot_hours


def get_tariff_rates(db: Session, project_id: int):

    tariffs = db.query(ElectricityTariff).filter(
        ElectricityTariff.project_id == project_id,
        ElectricityTariff.is_active.is_(True),
    ).all()

    if not tariffs:
        return 0.28, 0.12

    rates = [
        float(t.rate_per_kwh)
        for t in tariffs
    ]

    return max(rates), min(rates)


# ---------------------------------------------------------
# USER SESSION DATAFRAME
# ---------------------------------------------------------

def build_user_sessions_dataframe(
    db: Session,
    project_id: int,
):

    sessions = db.query(UserEVSession).filter(
        UserEVSession.project_id == project_id
    ).order_by(
        UserEVSession.arrival_time.asc()
    ).all()

    if not sessions:
        raise ValueError(
            "No user EV sessions found. Create or import sessions first."
        )

    rows = []

    for session in sessions:

        arrival = session.arrival_time
        departure = session.departure_time

        if departure <= arrival:
            raise ValueError(
                f"Invalid charging window for session {session.session_id}"
            )

        duration_hours = (
            departure - arrival
        ).total_seconds() / 3600.0

        rows.append({
            "session_ID": session.session_id,
            "El_kWh": float(session.required_energy_kwh),
            "arrival_time": arrival,
            "departure_time": departure,
            "Start_plugin": arrival,
            "End_plugout": departure,
            "Duration_hours": duration_hours,
            "max_charging_power_kw": float(
                session.max_charging_power_kw
            ),
            "Required_Energy_kWh": float(
                session.required_energy_kwh
            ),
            "session_id": session.session_id,
        })

    return pd.DataFrame(rows)


# ---------------------------------------------------------
# FORECAST RESULT STORAGE
# ---------------------------------------------------------

def save_forecast_result(
    db: Session,
    schedule_run_id: int,
    forecast_result: dict,
):

    model_name = forecast_result["model_name"]
    horizon = int(forecast_result["forecast_horizon"])

    forecast_values = forecast_result.get(
        "forecasted_demand_kW", []
    )

    evaluation = forecast_result.get(
        "evaluation_metrics", {}
    )

    selected_metrics = evaluation.get(
        "random_forest",
        evaluation.get("historical_baseline", {})
    )

    result = ForecastResult(
        schedule_run_id=schedule_run_id,
        model_name=model_name,
        forecast_horizon=horizon,
        forecasted_demand_kw=[
            float(v) for v in forecast_values
        ],
        mae=selected_metrics.get("mae"),
        rmse=selected_metrics.get("rmse"),
    )

    db.add(result)
    db.flush()

    return result


# ---------------------------------------------------------
# OPTIMIZED AND BASELINE ALLOCATION STORAGE
# ---------------------------------------------------------

def save_allocations(
    db: Session,
    schedule_run_id: int,
    original_df: pd.DataFrame,
    optimized_df: pd.DataFrame,
    fcfs_df: pd.DataFrame,
    equal_share_df: pd.DataFrame,
    slot_hours: float,
):
    allocation_count = 0

    session_windows = {}

    for _, row in original_df.iterrows():
        session_id = int(row["session_ID"])

        session_windows[session_id] = {
            "arrival": pd.Timestamp(row["arrival_time"]),
            "departure": pd.Timestamp(row["departure_time"]),
        }

    def parse_schedule(raw_schedule):
        if isinstance(raw_schedule, dict):
            return raw_schedule

        if isinstance(raw_schedule, str):
            try:
                parsed = ast.literal_eval(raw_schedule)
                return parsed if isinstance(parsed, dict) else {}
            except (ValueError, SyntaxError):
                return {}

        return {}

    def persist_strategy(
        dataframe,
        schedule_column,
        allocation_type,
    ):
        nonlocal allocation_count

        for _, row in dataframe.iterrows():
            session_id = int(row["session_ID"])

            if session_id not in session_windows:
                continue

            raw_schedule = row.get(
                schedule_column,
                {},
            )

            slot_schedule = parse_schedule(raw_schedule)

            sorted_slots = sorted(
                slot_schedule.items(),
                key=lambda item: pd.Timestamp(item[0]),
            )

            for slot_index, (slot_start, power) in enumerate(
                sorted_slots
            ):
                power_kw = max(0.0, float(power))

                if power_kw <= 1e-9:
                    continue

                slot_start_ts = pd.Timestamp(slot_start)

                slot_end_ts = (
                    slot_start_ts
                    + pd.Timedelta(hours=slot_hours)
                )

                session_window = session_windows[session_id]

                # Clip stored slot boundaries to the actual
                # session arrival/departure window.
                actual_start = max(
                    slot_start_ts,
                    session_window["arrival"],
                )

                actual_end = min(
                    slot_end_ts,
                    session_window["departure"],
                )

                if actual_end <= actual_start:
                    continue

                actual_duration_hours = (
                    actual_end - actual_start
                ).total_seconds() / 3600.0

                allocated_energy = (
                    power_kw * actual_duration_hours
                )

                db.add(
                    ScheduledAllocation(
                        schedule_run_id=schedule_run_id,
                        session_id=session_id,
                        slot_index=slot_index,
                        allocation_type=allocation_type,
                        slot_start=_to_naive_datetime(actual_start),
                        slot_end=_to_naive_datetime(actual_end),
                        optimized_power_kw=power_kw,
                        allocated_energy_kwh=allocated_energy,
                    )
                )

                allocation_count += 1

    # 1. Optimized allocation
    persist_strategy(
        dataframe=optimized_df,
        schedule_column="Time_Slot_Schedule",
        allocation_type="optimized",
    )

    # 2. FCFS allocation
    persist_strategy(
        dataframe=fcfs_df,
        schedule_column="FCFS_Time_Slot_Schedule",
        allocation_type="fcfs",
    )

    # 3. Equal-share allocation
    persist_strategy(
        dataframe=equal_share_df,
        schedule_column="EqualShare_Time_Slot_Schedule",
        allocation_type="equal_share",
    )

    db.flush()

    return allocation_count

# ---------------------------------------------------------
# EVALUATION METRICS STORAGE
# ---------------------------------------------------------

def save_evaluation_metrics(
    db: Session,
    schedule_run_id: int,
    metrics: dict,
    optimization_summary: dict,
):

    optimized = metrics.get("Optimized", {})
    baseline = metrics.get("FCFS", metrics.get("Baseline", {}))

    baseline_peak = baseline.get("Peak_Load_kW", 0.0)

    # Use the optimizer's actual site-level peak,
    # rather than the per-session maximum in evaluation_metrics.py.
    optimized_peak = optimization_summary.get(
        "peak_site_power_kW",
        optimized.get("Peak_Load_kW", 0.0)
    )

    waiting = optimized.get(
        "Average_Waiting_Time_hrs"
    )

    deadline_success = optimized.get(
        "Deadline_Success_Rate_pct"
    )

    unmet_energy = optimized.get(
        "Unmet_Energy_kWh"
    )

    # Model returns None when a metric cannot be calculated.
    # The database model currently declares these columns NOT NULL.
    # Preserve the unavailable status in run result_summary.
    metric_sources = optimized.get("Metric_Sources", {})

    if waiting is None:
        waiting = 0.0

    if deadline_success is None:
        deadline_success = 0.0

    if unmet_energy is None:
        unmet_energy = 0.0

    record = EvaluationMetrics(
        schedule_run_id=schedule_run_id,
        baseline_peak_load_kw=_as_decimal(baseline_peak),
        optimized_peak_load_kw=_as_decimal(optimized_peak),
        average_waiting_time_hrs=_as_decimal(waiting),
        deadline_success_rate_pct=_as_decimal(deadline_success),
        unmet_energy_kwh=_as_decimal(unmet_energy),
    )

    db.add(record)
    db.flush()

    return {
        "database_record_id": record.evaluation_metrics_id,
        "metric_sources": metric_sources,
        "raw_model_metrics": _safe_json(metrics),
    }


# ---------------------------------------------------------
# PIPELINE EXECUTION
# ---------------------------------------------------------

def execute_scheduling_pipeline(
    db: Session,
    project_id: int,
    schedule_run: ScheduleRun,
    include_forecast: bool = True,
):

    try:

        schedule_run.status = "running"
        schedule_run.started_at = datetime.now(timezone.utc)
        schedule_run.error_message = None

        db.commit()
        db.refresh(schedule_run)

        # 1. Site configuration
        site_config, site_limit, slot_hours = (
            get_active_site_configuration(db, project_id)
        )

        # 2. Tariffs
        peak_rate, off_peak_rate = get_tariff_rates(
            db, project_id
        )

        # 3. User sessions
        df = build_user_sessions_dataframe(
            db, project_id
        )

        # 4. Validate model input
        validator = InputValidator()

        if not validator.validate_session_data(df):
            raise ValueError(
                f"Model input validation failed: "
                f"{validator.get_validation_errors()}"
            )

        # 5. Forecasting
        forecast_result = None

        if include_forecast:

            forecaster = DemandForecaster(
                model_name="RandomForest",
                forecast_horizon=24,
            )

            from app.services.historical_dataset_service import (
                load_historical_dataset,
            )

            historical_df = load_historical_dataset()

            forecast_result = forecaster.forecast_demand(
                historical_df
            )

            save_forecast_result(
                db,
                schedule_run.schedule_run_id,
                forecast_result,
            )

        # 6. Optimization
        optimized_df, cost_metrics = run_ev_optimization(
            df=df,
            site_power_limit_kw=site_limit,
            slot_hours=slot_hours,
            peak_rate=peak_rate,
            off_peak_rate=off_peak_rate,
        )

        # 7. Baseline scheduling
        fcfs_df = BaselineScheduler.run_fcfs(
            df,
            site_power_limit_kw=site_limit,
            slot_hours=slot_hours,
        )

        equal_share_df = BaselineScheduler.run_equal_share(
            df,
            site_power_limit_kw=site_limit,
            slot_hours=slot_hours,
        )

        # 8. Evaluation
        evaluator = ModelEvaluationMetrics(
            interval_hours=slot_hours
        )

        evaluation_df = optimized_df.copy()

        evaluation = evaluator.calculate_all_metrics(
            df_baseline=fcfs_df,
            df_optimized=evaluation_df,
            df_fcfs=fcfs_df,
            df_equal_share=equal_share_df,
            peak_rate=peak_rate,
            off_peak_rate=off_peak_rate,
        )

        # 9. Persist allocations
        allocation_count = save_allocations(
            db=db,
            schedule_run_id=schedule_run.schedule_run_id,
            original_df=df,
            optimized_df=optimized_df,
            fcfs_df=fcfs_df,
            equal_share_df=equal_share_df,
            slot_hours=slot_hours,
        )

        # 10. Persist evaluation
        evaluation_storage = save_evaluation_metrics(
            db=db,
            schedule_run_id=schedule_run.schedule_run_id,
            metrics=evaluation,
            optimization_summary=cost_metrics,
        )

        # 11. Update ScheduleRun
        schedule_run.total_optimized_power_kw = _as_decimal(
            cost_metrics.get("total_optimized_power_kW", 0)
        )

        schedule_run.estimated_cost_usd = _as_decimal(
            cost_metrics.get("estimated_cost_usd", 0)
        )

        schedule_run.status = "completed"
        schedule_run.completed_at = datetime.now(timezone.utc)

        schedule_run.input_snapshot = {
            "site_configuration_id": site_config.site_configuration_id,
            "site_power_limit_kw": site_limit,
            "slot_hours": slot_hours,
            "peak_rate": peak_rate,
            "off_peak_rate": off_peak_rate,
            "session_count": len(df),
        }

        schedule_run.result_summary = {
            "optimization": _safe_json(cost_metrics),
            "evaluation": evaluation_storage,
            "allocation_count": allocation_count,
            "forecast": _safe_json(forecast_result),
        }

        db.commit()
        db.refresh(schedule_run)

        return schedule_run

    except Exception as exc:

        db.rollback()

        failed_run = db.query(ScheduleRun).filter(
            ScheduleRun.schedule_run_id ==
            schedule_run.schedule_run_id
        ).first()

        if failed_run is not None:

            failed_run.status = "failed"
            failed_run.completed_at = datetime.now(timezone.utc)
            failed_run.error_message = str(exc)

            db.commit()
            db.refresh(failed_run)

            return failed_run

        raise
