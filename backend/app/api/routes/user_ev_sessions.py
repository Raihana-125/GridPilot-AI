
import csv
from io import StringIO
from datetime import datetime
from decimal import Decimal, InvalidOperation

from fastapi import (
    APIRouter,
    Depends,
    File,
    HTTPException,
    UploadFile,
    status,
)

from sqlalchemy.orm import Session

from app.api.dependencies import get_db, get_current_user
from app.models.project import Project
from app.models.user_ev_session import UserEVSession

from app.schemas.user_ev_session import (
    UserEVSessionCreate,
    UserEVSessionResponse,
)


router = APIRouter(
    prefix="/projects/{project_id}/sessions",
    tags=["User EV Sessions"],
)


CSV_REQUIRED_COLUMNS = [
    "arrival_time",
    "departure_time",
    "required_energy_kwh",
    "max_charging_power_kw",
]


def get_owned_project(project_id: int, current_user, db: Session):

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


def validate_session_values(
    arrival_time,
    departure_time,
    required_energy,
    max_power,
):

    if arrival_time.tzinfo is None:
        raise ValueError(
            "arrival_time must include timezone offset"
        )

    if departure_time.tzinfo is None:
        raise ValueError(
            "departure_time must include timezone offset"
        )

    if departure_time <= arrival_time:
        raise ValueError(
            "departure_time must be after arrival_time"
        )

    if required_energy <= 0:
        raise ValueError(
            "required_energy_kwh must be greater than zero"
        )

    if max_power <= 0:
        raise ValueError(
            "max_charging_power_kw must be greater than zero"
        )

    duration_hours = (
        departure_time - arrival_time
    ).total_seconds() / 3600

    available_energy = float(max_power) * duration_hours

    if float(required_energy) > available_energy:
        raise ValueError(
            "Required energy exceeds the maximum energy "
            "available during the charging window"
        )


@router.post(
    "",
    response_model=UserEVSessionResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_user_session(
    project_id: int,
    session_data: UserEVSessionCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):

    get_owned_project(project_id, current_user, db)

    new_session = UserEVSession(
        project_id=project_id,
        created_by_user_id=current_user.id,

        arrival_time=session_data.arrival_time,
        departure_time=session_data.departure_time,

        required_energy_kwh=session_data.required_energy_kwh,
        max_charging_power_kw=session_data.max_charging_power_kw,

        source="manual",
    )

    try:
        db.add(new_session)
        db.commit()
        db.refresh(new_session)

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Could not save EV session",
        )

    return new_session


@router.post(
    "/import-csv",
    status_code=status.HTTP_201_CREATED,
)
async def import_user_sessions_csv(
    project_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):

    get_owned_project(project_id, current_user, db)

    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(
            status_code=400,
            detail="Please upload a CSV file",
        )

    content = await file.read()

    if not content:
        raise HTTPException(
            status_code=400,
            detail="Uploaded CSV file is empty",
        )

    if len(content) > 5 * 1024 * 1024:
        raise HTTPException(
            status_code=413,
            detail="CSV file must be smaller than 5 MB",
        )

    try:
        decoded_content = content.decode("utf-8-sig")
        reader = csv.DictReader(StringIO(decoded_content))

        if reader.fieldnames is None:
            raise ValueError("CSV header is missing")

        missing_columns = [
            column
            for column in CSV_REQUIRED_COLUMNS
            if column not in reader.fieldnames
        ]

        if missing_columns:
            raise ValueError(
                f"Missing CSV columns: {missing_columns}"
            )

        rows_to_insert = []

        for row_number, row in enumerate(reader, start=2):

            try:
                arrival = datetime.fromisoformat(
                    row["arrival_time"].strip()
                )

                departure = datetime.fromisoformat(
                    row["departure_time"].strip()
                )

                required_energy = Decimal(
                    row["required_energy_kwh"].strip()
                )

                max_power = Decimal(
                    row["max_charging_power_kw"].strip()
                )

                validate_session_values(
                    arrival,
                    departure,
                    required_energy,
                    max_power,
                )

                rows_to_insert.append(
                    UserEVSession(
                        project_id=project_id,
                        created_by_user_id=current_user.id,

                        arrival_time=arrival,
                        departure_time=departure,

                        required_energy_kwh=required_energy,
                        max_charging_power_kw=max_power,

                        source="csv",
                    )
                )

            except (
                ValueError,
                TypeError,
                InvalidOperation,
                AttributeError,
            ) as exc:

                raise ValueError(
                    f"CSV row {row_number}: {exc}"
                ) from exc

        if not rows_to_insert:
            raise ValueError("CSV contains no session rows")

        db.add_all(rows_to_insert)
        db.commit()

        return {
            "message": "CSV imported successfully",
            "filename": file.filename,
            "inserted_rows": len(rows_to_insert),
            "project_id": project_id,
        }

    except UnicodeDecodeError:
        db.rollback()
        raise HTTPException(
            status_code=422,
            detail="CSV must use UTF-8 encoding",
        )

    except ValueError as exc:
        db.rollback()
        raise HTTPException(
            status_code=422,
            detail=str(exc),
        )

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="CSV import failed",
        )

    finally:
        await file.close()


@router.get(
    "",
    response_model=list[UserEVSessionResponse],
)
def list_user_sessions(
    project_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):

    get_owned_project(project_id, current_user, db)

    sessions = db.query(UserEVSession).filter(
        UserEVSession.project_id == project_id
    ).order_by(
        UserEVSession.session_id
    ).all()

    return sessions
