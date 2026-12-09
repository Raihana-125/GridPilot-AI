
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.dependencies import get_db, get_current_user
from app.models.project import Project
from app.models.schedule_run import ScheduleRun
from app.models.evaluation_metrics import EvaluationMetrics


router = APIRouter(
    prefix="/projects/{project_id}/schedule-runs",
    tags=["Evaluation"],
)


def get_owned_run(project_id, run_id, current_user, db):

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

    return run


# GET: EVALUATION METRICS

@router.get("/{run_id}/evaluation")
def get_evaluation(
    project_id: int,
    run_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):

    run = get_owned_run(
        project_id, run_id, current_user, db
    )

    if run.status != "completed":
        raise HTTPException(
            status_code=409,
            detail=f"Schedule run is {run.status}. Evaluation is not ready.",
        )

    metrics = db.query(EvaluationMetrics).filter(
        EvaluationMetrics.schedule_run_id == run_id
    ).first()

    if metrics is None:
        raise HTTPException(
            status_code=404,
            detail="Evaluation metrics not found",
        )

    evaluation_summary = (
        run.result_summary or {}
    ).get("evaluation", {})

    raw_metrics = evaluation_summary.get(
        "raw_model_metrics", {}
    )

    optimized_metrics = raw_metrics.get(
        "Optimized", {}
    )

    return {
        "schedule_run_id": run_id,
        "evaluation_metrics_id": metrics.evaluation_metrics_id,
        "baseline_peak_load_kw": metrics.baseline_peak_load_kw,
        "optimized_peak_load_kw": metrics.optimized_peak_load_kw,
        "average_waiting_time_hrs": metrics.average_waiting_time_hrs,
        "deadline_success_rate_pct": metrics.deadline_success_rate_pct,
        "unmet_energy_kwh": metrics.unmet_energy_kwh,
        "metric_sources": optimized_metrics.get(
            "Metric_Sources", {}
        ),
        "evaluated_at": metrics.evaluated_at,
    }



# GET: OPTIMIZED VS FCFS VS EQUAL-SHARE COMPARISON

@router.get("/{run_id}/comparison")
def get_schedule_comparison(
    project_id: int,
    run_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):

    run = get_owned_run(
        project_id, run_id, current_user, db
    )

    if run.status != "completed":
        raise HTTPException(
            status_code=409,
            detail=f"Schedule run is {run.status}. Comparison is not ready.",
        )

    # Retrieve evaluation data saved by the scheduling pipeline
    evaluation_summary = (
        run.result_summary or {}
    ).get("evaluation", {})

    comparison = evaluation_summary.get(
        "raw_model_metrics", {}
    )

    if not comparison:
        raise HTTPException(
            status_code=404,
            detail="Comparison data not found",
        )

    # Retrieve optimization summary
    optimization_summary = (
        run.result_summary or {}
    ).get("optimization", {})
    
    # Extract metric sources for each strategy
    evaluation_sources = {
        strategy: metrics.get("Metric_Sources", {})
        for strategy, metrics in comparison.items()
        if isinstance(metrics, dict)
    }

    return {
        "schedule_run_id": run_id,

        "comparison": comparison,

        "optimization_summary": optimization_summary,

        "evaluation_sources": evaluation_sources,
    }
