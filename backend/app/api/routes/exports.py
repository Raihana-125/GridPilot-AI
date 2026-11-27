
import csv
from io import StringIO

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.api.dependencies import get_db, get_current_user
from app.models.project import Project
from app.models.schedule_run import ScheduleRun
from app.models.scheduled_allocation import ScheduledAllocation
from app.models.user_ev_session import UserEVSession


router = APIRouter(
    prefix="/projects/{project_id}/schedule-runs",
    tags=["CSV Exports"],
)


@router.get("/{run_id}/export/csv")
def export_optimized_schedule_csv(
    project_id: int,
    run_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):

    # Check project ownership and run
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

    if run.status != "completed":
        raise HTTPException(
            status_code=409,
            detail=f"Schedule run is {run.status}. CSV is not ready.",
        )

    allocations = db.query(
        ScheduledAllocation,
        UserEVSession,
    ).join(
        UserEVSession,
        UserEVSession.session_id ==
        ScheduledAllocation.session_id
    ).filter(
        ScheduledAllocation.schedule_run_id == run_id,
        ScheduledAllocation.allocation_type == "optimized",
    ).order_by(
        ScheduledAllocation.slot_start.asc(),
        ScheduledAllocation.session_id.asc(),
    ).all()

    if not allocations:
        raise HTTPException(
            status_code=404,
            detail="No optimized allocations found for this run",
        )

    output = StringIO()

    writer = csv.writer(output)

    writer.writerow([
        "schedule_run_id",
        "session_id",
        "arrival_time",
        "departure_time",
        "slot_index",
        "slot_start",
        "slot_end",
        "optimized_power_kw",
        "allocated_energy_kwh",
    ])

    for allocation, session in allocations:

        writer.writerow([
            allocation.schedule_run_id,
            allocation.session_id,
            session.arrival_time.isoformat(),
            session.departure_time.isoformat(),
            allocation.slot_index,
            allocation.slot_start.isoformat()
                if allocation.slot_start else "",
            allocation.slot_end.isoformat()
                if allocation.slot_end else "",
            allocation.optimized_power_kw,
            allocation.allocated_energy_kwh,
        ])

    output.seek(0)

    filename = f"gridpilot_optimized_schedule_run_{run_id}.csv"

    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={
            "Content-Disposition":
                f'attachment; filename="{filename}"'
        },
    )
