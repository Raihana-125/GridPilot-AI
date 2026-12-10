
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.dependencies import get_db, get_current_user
from app.models.project import Project
from app.models.schedule_run import ScheduleRun
from app.models.scheduled_allocation import ScheduledAllocation

from app.services.scheduling_pipeline_service import (
    execute_scheduling_pipeline,
)


router = APIRouter(
    prefix="/projects/{project_id}",
    tags=["Optimization"],
)


class OptimizationRequest(BaseModel):
    run_name: str | None = Field(
        default="Optimization Run",
        max_length=150,
    )


ALLOCATION_TYPES = (
    "optimized",
    "fcfs",
    "equal_share",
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


def check_run(project_id, run_id, current_user, db):

    run = db.query(ScheduleRun).join(
        Project,
        Project.project_id == ScheduleRun.project_id,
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


# # POST: RUN OPTIMIZATION

# @router.post("/optimize", status_code=201)
# def optimize_schedule(
#     project_id: int,
#     payload: OptimizationRequest = OptimizationRequest(),
#     db: Session = Depends(get_db),
#     current_user=Depends(get_current_user),
# ):

#     check_project(project_id, current_user, db)

#     run = ScheduleRun(
#         project_id=project_id,
#         run_name=payload.run_name,
#         status="pending",
#     )

#     db.add(run)
#     db.commit()
#     db.refresh(run)

#     run = execute_scheduling_pipeline(
#         db=db,
#         project_id=project_id,
#         schedule_run=run,
#         include_forecast=False,
#     )

#     return {
#         "message": "Optimization execution finished",
#         "schedule_run": run,
#     }


# GET: OPTIMIZED, FCFS AND EQUAL-SHARE ALLOCATIONS

@router.get("/schedule-runs/{run_id}/allocations")
def get_schedule_allocations(
    project_id: int,
    run_id: int,
    allocation_type: str | None = None,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):

    check_run(
        project_id,
        run_id,
        current_user,
        db,
    )

    if (
        allocation_type is not None
        and allocation_type not in ALLOCATION_TYPES
    ):
        raise HTTPException(
            status_code=400,
            detail=(
                "allocation_type must be one of: "
                "optimized, fcfs, equal_share"
            ),
        )

    query = db.query(ScheduledAllocation).filter(
        ScheduledAllocation.schedule_run_id == run_id
    )

    if allocation_type is not None:
        query = query.filter(
            ScheduledAllocation.allocation_type == allocation_type
        )

    allocations = query.order_by(
        ScheduledAllocation.allocation_type.asc(),
        ScheduledAllocation.session_id.asc(),
        ScheduledAllocation.slot_start.asc(),
        ScheduledAllocation.slot_index.asc(),
    ).all()

    result = {
        "optimized_allocations": [],
        "fcfs_allocations": [],
        "equal_share_allocations": [],
    }

    for item in allocations:

        record = {
            "allocation_id": item.allocation_id,
            "schedule_run_id": item.schedule_run_id,
            "session_id": item.session_id,
            "slot_index": item.slot_index,
            "allocation_type": item.allocation_type,
            "slot_start": item.slot_start,
            "slot_end": item.slot_end,
            "power_kw": float(item.optimized_power_kw),
            "allocated_energy_kwh": (
                float(item.allocated_energy_kwh)
                if item.allocated_energy_kwh is not None
                else None
            ),
        }

        if item.allocation_type == "optimized":
            result["optimized_allocations"].append(record)

        elif item.allocation_type == "fcfs":
            result["fcfs_allocations"].append(record)

        elif item.allocation_type == "equal_share":
            result["equal_share_allocations"].append(record)

    return {
        "schedule_run_id": run_id,
        "total_allocations": len(allocations),
        **result,
    }
