import json
from pathlib import Path
from typing import Any, Dict, Optional, Tuple
import pandas as pd

from .demand_forecaster import DemandForecaster
from .input_validator import InputValidator
from .evaluation_metrics import EvaluationMetrics
from .api_contract import APIContractSerializer
from .optimization_engine import run_ev_optimization
from .baselines import BaselineScheduler


def load_ev_dataset(csv_path: Path) -> pd.DataFrame:
    """Load CSV handling both semicolon (;) and comma (,) delimiters."""
    with open(csv_path, "r", encoding="utf-8-sig") as f:
        first_line = f.readline()
    sep = ";" if ";" in first_line else ","
    df = pd.read_csv(csv_path, sep=sep)
    df.columns = [col.strip() for col in df.columns]
    return df


def run_pipeline(
    df: Optional[pd.DataFrame] = None,
    csv_path: Optional[str | Path] = None,
    site_power_limit_kw: float = 10000.0,
    slot_hours: float = 1.0,
    forecast_model: str = "SimpleMovingAverage",
    forecast_horizon: int = 24,
    peak_rate: float = 0.28,
    off_peak_rate: float = 0.12,
    save_artifacts: bool = False,
    json_filename: str = "api_response_contract.json",
    csv_output_filename: str = "optimized_charging_schedule.csv",
) -> Tuple[Dict[str, Any], pd.DataFrame]:
    
    """
    Execute the GridPilot-AI pipeline using a DataFrame provided by the backend
    service layer (or an optional csv_path). Returns (payload_dict, optimized_df).
    """
    source_label = "backend_dataframe"

    if df is None:
        if csv_path is None:
            raise ValueError(
                "Either 'df' (from backend dataset service) or 'csv_path' must be provided."
            )
        resolved_path = Path(csv_path)
        if not resolved_path.exists():
            raise FileNotFoundError(f"Dataset file not found at: {resolved_path}")
        df = load_ev_dataset(resolved_path)
        source_label = str(resolved_path)
    else:
        df = df.copy()
        df.columns = [str(col).strip() for col in df.columns]

    # ১. Data validation (InputValidator)
    validator = InputValidator()
    if not validator.validate_session_data(df):
        errors = validator.get_validation_errors()
        raise ValueError(f"Data validation failed: {errors}")

    # ২. Demand Forecasting (DemandForecaster)
    forecaster = DemandForecaster(
        model_name=forecast_model, forecast_horizon=forecast_horizon
    )
    forecast_results = forecaster.forecast_demand(df)

    # ৩. Optimization run (optimization_engine)
    optimized_df, cost_metrics = run_ev_optimization(
    df=df,
    site_power_limit_kw=site_power_limit_kw,
    slot_hours=slot_hours,
    peak_rate=peak_rate,
    off_peak_rate=off_peak_rate,
    )

    # ৪. Baseline Schedulers (FCFS & Equal-Share)
    fcfs_df = BaselineScheduler.run_fcfs(
    df,
    site_power_limit_kw=site_power_limit_kw,
    slot_hours=slot_hours,
    )

    equal_share_df = BaselineScheduler.run_equal_share(
    df,
    site_power_limit_kw=site_power_limit_kw,
    slot_hours=slot_hours,
    )

    # ৫. Evaluation Metrics (EvaluationMetrics)
    metrics_evaluator = EvaluationMetrics()
    eval_results = metrics_evaluator.calculate_all_metrics(
        df_baseline=df,
        df_optimized=optimized_df,
        df_fcfs=fcfs_df,
        df_equal_share=equal_share_df,
        peak_rate=peak_rate,
        off_peak_rate=off_peak_rate,
    )

    # ৬. API Contract Formatting (APIContractSerializer -> Python dict)
    payload_dict = APIContractSerializer.build_payload(
        schedule_df=optimized_df,
        cost_metrics=cost_metrics,
        forecast_data=forecast_results,
        evaluation_metrics=eval_results,
        metadata={
            "source_file": source_label,
            "site_power_limit_kw": site_power_limit_kw,
            "row_count": len(df),
        },
    )

    # ৭. Optional artifact export (disabled by default for API service calls)
    if save_artifacts:
        with open(json_filename, "w", encoding="utf-8") as f:
            json.dump(payload_dict, f, indent=4, ensure_ascii=False)
        optimized_df.to_csv(csv_output_filename, index=False)

    return payload_dict, optimized_df


if __name__ == "__main__":
    # Backend service layer should call run_pipeline(df=...) directly.
    print("GridPilot-AI main module loaded. Pass a DataFrame via run_pipeline(df=...).")