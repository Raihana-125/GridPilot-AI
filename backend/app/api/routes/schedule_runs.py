
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.dependencies import get_db, get_current_user
from app.models.project import Project
from app.models.schedule_run import ScheduleRun

from app.services.scheduling_pipeline_service import (
    execute_scheduling_pipeline,
)


router = APIRouter(
    prefix="/projects/{project_id}/schedule-runs",
    tags=["Schedule Runs"],
)


class ScheduleRunCreate(BaseModel):
    run_name: str | None = Field(
        default=None,
        max_length=150
    )


def get_owned_project(project_id, current_user, db):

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
            detail="Schedule run not found or access denied",
        )

    return run


# POST: CREATE RUN AND EXECUTE COMPLETE PIPELINE

@router.post("", status_code=201)
def create_schedule_run(
    project_id: int,
    payload: ScheduleRunCreate = ScheduleRunCreate(),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):

    get_owned_project(project_id, current_user, db)

    run = ScheduleRun(
        project_id=project_id,
        run_name=payload.run_name,
        status="pending",
    )

    db.add(run)
    db.commit()
    db.refresh(run)

    run = execute_scheduling_pipeline(
        db=db,
        project_id=project_id,
        schedule_run=run,
        include_forecast=False,
    )

    return {
        "message": "Scheduling pipeline execution finished",
        "schedule_run": run,
    }


# GET: LIST PROJECT RUNS

@router.get("")
def list_schedule_runs(
    project_id: int,
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):

    get_owned_project(project_id, current_user, db)

    query = db.query(ScheduleRun).filter(
        ScheduleRun.project_id == project_id
    )

    total = query.count()

    runs = query.order_by(
        ScheduleRun.created_at.desc()
    ).offset(skip).limit(limit).all()

    return {
        "total": total,
        "skip": skip,
        "limit": limit,
        "items": runs,
    }


# GET: SINGLE RUN

@router.get("/{run_id}")
def get_schedule_run(
    project_id: int,
    run_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):

    run = get_owned_run(
        project_id, run_id, current_user, db
    )

    return run


# GET: RUN STATUS

@router.get("/{run_id}/status")
def get_schedule_run_status(
    project_id: int,
    run_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):

    run = get_owned_run(
        project_id, run_id, current_user, db
    )

    return {
        "schedule_run_id": run.schedule_run_id,
        "project_id": run.project_id,
        "status": run.status,
        "started_at": run.started_at,
        "completed_at": run.completed_at,
        "error_message": run.error_message,
    }


# DELETE: DELETE RUN AND RELATED RESULTS

@router.delete("/{run_id}")
def delete_schedule_run(
    project_id: int,
    run_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):

    run = get_owned_run(
        project_id, run_id, current_user, db
    )

    db.delete(run)
    db.commit()

    return {
        "message": "Schedule run deleted successfully",
        "schedule_run_id": run_id,
    }
