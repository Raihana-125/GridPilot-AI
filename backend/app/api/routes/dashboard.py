from datetime import date, datetime, timedelta, timezone

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.dependencies import get_db, get_current_user
from app.models.project import Project
from app.models.user_ev_session import UserEVSession
from app.models.schedule_run import ScheduleRun

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/summary")
def get_dashboard_summary(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """Return dashboard aggregates scoped to the authenticated user."""
    projects = (
        db.query(Project)
        .filter(Project.owner_id == current_user.id)
        .order_by(Project.created_at.desc())
        .all()
    )
    project_ids = [project.project_id for project in projects]

    sessions = []
    if project_ids:
        sessions = (
            db.query(UserEVSession)
            .filter(UserEVSession.project_id.in_(project_ids))
            .order_by(UserEVSession.created_at.desc())
            .all()
        )

    project_names = {p.project_id: p.project_name for p in projects}
    energy_by_project = {p.project_id: 0.0 for p in projects}
    daily = {}
    today = datetime.now(timezone.utc).date()
    first_day = today - timedelta(days=29)

    for offset in range(30):
        day = first_day + timedelta(days=offset)
        daily[day.isoformat()] = {"energy_kwh": 0.0, "sessions": 0}

    for session in sessions:
        energy = float(session.required_energy_kwh or 0)
        energy_by_project[session.project_id] = (
            energy_by_project.get(session.project_id, 0.0) + energy
        )
        arrival = session.arrival_time
        if arrival is not None:
            day = arrival.date().isoformat()
            if day in daily:
                daily[day]["energy_kwh"] += energy
                daily[day]["sessions"] += 1

    top_projects = sorted(
        [
            {
                "project_id": project_id,
                "project_name": project_names[project_id],
                "energy_kwh": round(energy, 2),
            }
            for project_id, energy in energy_by_project.items()
        ],
        key=lambda item: item["energy_kwh"],
        reverse=True,
    )[:5]

    activities = []
    for project in projects:
        activities.append({
            "type": "project",
            "title": "Project created",
            "description": project.project_name,
            "timestamp": project.created_at.isoformat() if project.created_at else None,
        })

    for session in sessions:
        activities.append({
            "type": "session",
            "title": "EV session added",
            "description": project_names.get(session.project_id, "Project"),
            "timestamp": session.created_at.isoformat() if session.created_at else None,
        })

    if project_ids:
        runs = (
            db.query(ScheduleRun)
            .filter(ScheduleRun.project_id.in_(project_ids))
            .order_by(ScheduleRun.created_at.desc())
            .limit(10)
            .all()
        )
        for run in runs:
            activities.append({
                "type": "optimization",
                "title": "Optimization run " + (run.status or "updated"),
                "description": run.run_name or project_names.get(run.project_id, "Project"),
                "timestamp": run.created_at.isoformat() if run.created_at else None,
            })

    activities.sort(key=lambda item: item["timestamp"] or "", reverse=True)

    return {
        "username": current_user.username,
        "total_projects": len(projects),
        "total_sessions": len(sessions),
        "total_energy_kwh": round(sum(float(s.required_energy_kwh or 0) for s in sessions), 2),
        "energy_usage": [
            {"date": day, **values}
            for day, values in daily.items()
        ],
        "top_projects": top_projects,
        "recent_activity": activities[:5],
    }
