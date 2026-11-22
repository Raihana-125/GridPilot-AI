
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
from sqlalchemy.exc import SQLAlchemyError

from app.api.dependencies import get_db, get_current_user

from app.models.project import Project
from app.models.user_ev_session import UserEVSession

from app.schemas.user_ev_session import (
    UserEVSessionCreate,
    UserEVSessionUpdate,
    UserEVSessionResponse,
)


router = APIRouter(
    prefix="/projects/{project_id}/sessions",
    tags=["User EV Sessions"],
)


# CSV CONFIGURATION

CSV_REQUIRED_COLUMNS = [
    "arrival_time",
    "departure_time",
    "required_energy_kwh",
    "max_charging_power_kw",
]

MAX_CSV_SIZE = 5 * 1024 * 1024


# PROJECT OWNERSHIP

def get_owned_project(
    project_id: int,
    current_user,
    db: Session
):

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


# SESSION VALIDATION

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

    if not required_energy.is_finite():
        raise ValueError(
            "required_energy_kwh must be a finite number"
        )

    if not max_power.is_finite():
        raise ValueError(
            "max_charging_power_kw must be a finite number"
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

    available_energy = (
        float(max_power) * duration_hours
    )

    if float(required_energy) > available_energy:
        raise ValueError(
            "Required energy exceeds the maximum energy "
            "available during the charging window"
        )


# CSV PARSER (SHARED BY VALIDATE AND IMPORT)

def parse_sessions_csv(content: bytes):

    try:
        decoded_content = content.decode("utf-8-sig")

    except UnicodeDecodeError:
        raise HTTPException(
            status_code=422,
            detail="CSV must use UTF-8 encoding",
        )

    reader = csv.DictReader(
        StringIO(decoded_content)
    )

    if reader.fieldnames is None:
        raise HTTPException(
            status_code=422,
            detail="CSV header is missing",
        )

    # Remove accidental spaces from headers
    reader.fieldnames = [
        name.strip() if name else ""
        for name in reader.fieldnames
    ]

    missing_columns = [
        column
        for column in CSV_REQUIRED_COLUMNS
        if column not in reader.fieldnames
    ]

    if missing_columns:
        raise HTTPException(
            status_code=422,
            detail={
                "message": "Missing required CSV columns",
                "missing_columns": missing_columns,
            },
        )

    valid_rows = []
    errors = []

    for row_number, row in enumerate(reader, start=2):

        try:

            # Ignore completely empty rows
            if not any(
                str(value or "").strip()
                for value in row.values()
            ):
                continue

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

            valid_rows.append({
                "arrival_time": arrival,
                "departure_time": departure,
                "required_energy_kwh": required_energy,
                "max_charging_power_kw": max_power,
            })

        except (
            ValueError,
            TypeError,
            InvalidOperation,
            AttributeError,
            KeyError,
        ) as exc:

            errors.append({
                "row": row_number,
                "error": str(exc),
            })

    if not valid_rows and not errors:
        raise HTTPException(
            status_code=422,
            detail="CSV contains no session rows",
        )

    return valid_rows, errors


# 1. CREATE MANUAL EV SESSION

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

    get_owned_project(
        project_id,
        current_user,
        db
    )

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

    except SQLAlchemyError:

        db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Could not save EV session",
        )

    return new_session


# 2. LIST ALL PROJECT EV SESSIONS

@router.get(
    "",
    response_model=list[UserEVSessionResponse],
)
def list_user_sessions(

    project_id: int,

    db: Session = Depends(get_db),

    current_user=Depends(get_current_user),

):

    get_owned_project(
        project_id,
        current_user,
        db
    )

    sessions = db.query(UserEVSession).filter(

        UserEVSession.project_id == project_id

    ).order_by(

        UserEVSession.session_id

    ).all()

    return sessions



# 3. GET SINGLE EV SESSION

@router.get(
    "/{session_id}",
    response_model=UserEVSessionResponse,
)
def get_user_session(

    project_id: int,

    session_id: int,

    db: Session = Depends(get_db),

    current_user=Depends(get_current_user),

):

    get_owned_project(
        project_id,
        current_user,
        db
    )

    session = db.query(UserEVSession).filter(

        UserEVSession.session_id == session_id,

        UserEVSession.project_id == project_id

    ).first()

    if session is None:

        raise HTTPException(
            status_code=404,
            detail="EV session not found",
        )

    return session


# 4. UPDATE EV SESSION

@router.patch(
    "/{session_id}",
    response_model=UserEVSessionResponse,
)
def update_user_session(

    project_id: int,

    session_id: int,

    session_data: UserEVSessionUpdate,

    db: Session = Depends(get_db),

    current_user=Depends(get_current_user),

):

    get_owned_project(
        project_id,
        current_user,
        db
    )

    session = db.query(UserEVSession).filter(

        UserEVSession.session_id == session_id,

        UserEVSession.project_id == project_id

    ).first()

    if session is None:

        raise HTTPException(
            status_code=404,
            detail="EV session not found",
        )

    update_data = session_data.model_dump(
        exclude_unset=True
    )

    if any(value is None for value in update_data.values()):
        raise HTTPException(
        status_code=422,
        detail="Session fields cannot be null"
    )

    if not update_data:

        raise HTTPException(
            status_code=400,
            detail="No fields provided for update",
        )

    # Merge old and new values before validating
    new_arrival = update_data.get(
        "arrival_time",
        session.arrival_time
    )

    new_departure = update_data.get(
        "departure_time",
        session.departure_time
    )

    new_energy = update_data.get(
        "required_energy_kwh",
        session.required_energy_kwh
    )

    new_power = update_data.get(
        "max_charging_power_kw",
        session.max_charging_power_kw
    )

    try:

        validate_session_values(
            new_arrival,
            new_departure,
            new_energy,
            new_power,
        )

    except (ValueError, TypeError, InvalidOperation) as exc:

        raise HTTPException(
            status_code=422,
            detail=str(exc),
        )

    for field, value in update_data.items():

        setattr(session, field, value)

    try:

        db.commit()

        db.refresh(session)

    except SQLAlchemyError:

        db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Could not update EV session",
        )

    return session


# 5. DELETE EV SESSION

@router.delete(
    "/{session_id}",
    status_code=status.HTTP_200_OK,
)
def delete_user_session(

    project_id: int,

    session_id: int,

    db: Session = Depends(get_db),

    current_user=Depends(get_current_user),

):

    get_owned_project(
        project_id,
        current_user,
        db
    )

    session = db.query(UserEVSession).filter(

        UserEVSession.session_id == session_id,

        UserEVSession.project_id == project_id

    ).first()

    if session is None:

        raise HTTPException(
            status_code=404,
            detail="EV session not found",
        )

    # Prevent deleting sessions already used in schedules
    if session.allocations:

        raise HTTPException(
            status_code=409,
            detail=(
                "This session is already used in a schedule. "
                "It cannot be deleted."
            ),
        )

    try:

        db.delete(session)

        db.commit()

    except SQLAlchemyError:

        db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Could not delete EV session",
        )

    return {
        "message": "EV session deleted successfully",
        "session_id": session_id,
    }


# 6. VALIDATE CSV WITHOUT SAVING


@router.post(
    "/validate",
)
async def validate_user_sessions_csv(

    project_id: int,

    file: UploadFile = File(...),

    db: Session = Depends(get_db),

    current_user=Depends(get_current_user),

):

    get_owned_project(
        project_id,
        current_user,
        db
    )

    if not file.filename or not file.filename.lower().endswith(".csv"):

        raise HTTPException(
            status_code=400,
            detail="Please upload a CSV file",
        )

    try:

        content = await file.read(MAX_CSV_SIZE + 1)

        if not content:

            raise HTTPException(
                status_code=400,
                detail="Uploaded CSV file is empty",
            )

        if len(content) > MAX_CSV_SIZE:

            raise HTTPException(
                status_code=413,
                detail="CSV file must be smaller than 5 MB",
            )

        valid_rows, errors = parse_sessions_csv(content)

        return {
            "filename": file.filename,
            "project_id": project_id,
            "total_valid_rows": len(valid_rows),
            "total_invalid_rows": len(errors),
            "is_valid": len(errors) == 0 and len(valid_rows) > 0,
            "errors": errors,
        }

    finally:

        await file.close()


# 7. IMPORT CSV INTO DATABASE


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

    get_owned_project(
        project_id,
        current_user,
        db
    )

    if not file.filename or not file.filename.lower().endswith(".csv"):

        raise HTTPException(
            status_code=400,
            detail="Please upload a CSV file",
        )

    try:

        content = await file.read(MAX_CSV_SIZE + 1)

        if not content:

            raise HTTPException(
                status_code=400,
                detail="Uploaded CSV file is empty",
            )

        if len(content) > MAX_CSV_SIZE:

            raise HTTPException(
                status_code=413,
                detail="CSV file must be smaller than 5 MB",
            )

        valid_rows, errors = parse_sessions_csv(content)

        # Import is all-or-nothing
        if errors:

            raise HTTPException(
                status_code=422,
                detail={
                    "message": "CSV contains invalid rows. No data imported.",
                    "total_valid_rows": len(valid_rows),
                    "total_invalid_rows": len(errors),
                    "errors": errors,
                },
            )

        rows_to_insert = [

            UserEVSession(
                project_id=project_id,

                created_by_user_id=current_user.id,

                arrival_time=row["arrival_time"],

                departure_time=row["departure_time"],

                required_energy_kwh=row["required_energy_kwh"],

                max_charging_power_kw=row["max_charging_power_kw"],

                source="csv",
            )

            for row in valid_rows
        ]

        db.add_all(rows_to_insert)

        db.commit()

        return {
            "message": "CSV imported successfully",
            "filename": file.filename,
            "inserted_rows": len(rows_to_insert),
            "project_id": project_id,
        }

    except HTTPException:

        db.rollback()

        raise

    except SQLAlchemyError:

        db.rollback()

        raise HTTPException(
            status_code=500,
            detail="CSV import failed during database operation",
        )

    finally:

        await file.close()
