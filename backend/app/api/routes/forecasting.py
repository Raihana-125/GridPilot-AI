
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.dependencies import get_db, get_current_user
from app.models.project import Project
from app.models.schedule_run import ScheduleRun

from app.services.historical_dataset_service import (
    load_historical_dataset,
)

from app.services.scheduling_pipeline_service import (
    save_forecast_result,
)
from model_engine.demand_forecaster import DemandForecaster


router = APIRouter(
    prefix="/projects/{project_id}/forecast",
    tags=["Forecasting"],
)


class ForecastRequest(BaseModel):
    model_name: str = Field(
        default="RandomForest",
        max_length=100
    )

    forecast_horizon: int = Field(
        default=24,
        ge=1,
        le=168
    )


def check_project(project_id, current_user, db):

    project = db.query(Project).filter(
        Project.project_id == project_id,
        Project.owner_id == current_user.id,
    ).first()

    if project is None:
        raise HTTPException(
            status_code=404,
            detail="Project not found or access denied",
        )

    return project


# POST: GENERATE FORECAST

@router.post("", status_code=201)
def generate_forecast(
    project_id: int,
    payload: ForecastRequest = ForecastRequest(),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):

    check_project(project_id, current_user, db)

    run = ScheduleRun(
        project_id=project_id,
        run_name="Demand Forecast",
        status="running",
        started_at=datetime.now(timezone.utc),
    )

    db.add(run)
    db.commit()
    db.refresh(run)

    try:

        historical_df = load_historical_dataset()

        forecaster = DemandForecaster(
            model_name=payload.model_name,
            forecast_horizon=payload.forecast_horizon,
        )

        forecast = forecaster.forecast_demand(
            historical_df
        )

        forecast_record = save_forecast_result(
            db=db,
            schedule_run_id=run.schedule_run_id,
            forecast_result=forecast,
        )

        run.status = "completed"
        run.completed_at = datetime.now(timezone.utc)

        run.result_summary = {
            "forecast_model": forecast["model_name"],
            "forecast_horizon": forecast["forecast_horizon"],
            "forecast_notes": forecast.get("notes"),
        }

        db.commit()
        db.refresh(run)
        db.refresh(forecast_record)

        return {
            "message": "Forecast generated successfully",
            "schedule_run_id": run.schedule_run_id,
            "forecast_result": {
                "forecast_result_id":
                    forecast_record.forecast_result_id,
                "model_name": forecast_record.model_name,
                "forecast_horizon":
                    forecast_record.forecast_horizon,
                "forecasted_demand_kw":
                    forecast_record.forecasted_demand_kw,
                "mae": forecast_record.mae,
                "rmse": forecast_record.rmse,
                "generated_at": forecast_record.generated_at,
                "timestamps": forecast.get("timestamps", []),
                "baseline_forecast_kw":
                    forecast.get("baseline_forecast_kW", []),
                "evaluation_metrics":
                    forecast.get("evaluation_metrics", {}),
                "notes": forecast.get("notes"),
            },
        }

    except Exception as exc:

        db.rollback()

        failed_run = db.query(ScheduleRun).filter(
            ScheduleRun.schedule_run_id == run.schedule_run_id
        ).first()

        if failed_run:
            failed_run.status = "failed"
            failed_run.completed_at = datetime.now(timezone.utc)
            failed_run.error_message = str(exc)
            db.commit()

        raise HTTPException(
            status_code=500,
            detail=f"Forecast generation failed: {str(exc)}",
        )


# GET: FORECAST BY RUN ID

@router.get("/{run_id}")
def get_forecast(
    project_id: int,
    run_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):

    check_project(project_id, current_user, db)

    run = db.query(ScheduleRun).join(
        Project,
        Project.project_id == ScheduleRun.project_id
    ).filter(
        ScheduleRun.schedule_run_id == run_id,
        ScheduleRun.project_id == project_id,
        Project.owner_id == current_user.id,
    ).first()

    if run is None:
        raise HTTPException(
            status_code=404,
            detail="Schedule run not found",
        )

    from app.models.forecast_result import ForecastResult

    result = db.query(ForecastResult).filter(
        ForecastResult.schedule_run_id == run_id
    ).order_by(
        ForecastResult.generated_at.desc()
    ).first()

    if result is None:
        raise HTTPException(
            status_code=404,
            detail="Forecast result not found for this run",
        )

    return result
