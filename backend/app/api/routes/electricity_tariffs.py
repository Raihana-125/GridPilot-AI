
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy.exc import SQLAlchemyError

from app.api.dependencies import get_db, get_current_user

from app.models.project import Project
from app.models.electricity_tariff import ElectricityTariff

from app.schemas.electricity_tariff import (
    ElectricityTariffCreate,
    ElectricityTariffUpdate,
    ElectricityTariffResponse,
)


router = APIRouter(
    prefix="/projects/{project_id}/tariffs",
    tags=["Electricity Tariffs"],
)


# --------------------------------------------------
# PROJECT OWNERSHIP
# --------------------------------------------------

def get_owned_project(project_id, current_user, db):

    project = db.query(Project).filter(

        Project.project_id == project_id,

        Project.owner_id == current_user.id

    ).first()

    if project is None:

        raise HTTPException(
            status_code=404,
            detail="Project not found or access denied"
        )

    return project


# --------------------------------------------------
# TARIFF VALIDATION
# --------------------------------------------------

def validate_tariff_period(start_time, end_time, valid_from, valid_until):

    if start_time == end_time:

        raise HTTPException(
            status_code=422,
            detail="start_time and end_time cannot be identical"
        )

    if (
        valid_from is not None
        and valid_until is not None
        and valid_until < valid_from
    ):

        raise HTTPException(
            status_code=422,
            detail="valid_until cannot be earlier than valid_from"
        )


# --------------------------------------------------
# 1. CREATE ELECTRICITY TARIFF
# --------------------------------------------------

@router.post(
    "",
    response_model=ElectricityTariffResponse,
    status_code=status.HTTP_201_CREATED
)
def create_electricity_tariff(

    project_id: int,

    data: ElectricityTariffCreate,

    db: Session = Depends(get_db),

    current_user=Depends(get_current_user)

):

    get_owned_project(project_id, current_user, db)

    tariff = ElectricityTariff(

        project_id=project_id,

        tariff_name=data.tariff_name,

        start_time=data.start_time,

        end_time=data.end_time,

        rate_per_kwh=data.rate_per_kwh,

        currency=data.currency,

        day_type=data.day_type,

        valid_from=data.valid_from,

        valid_until=data.valid_until,

        is_active=data.is_active

    )

    try:

        db.add(tariff)

        db.commit()

        db.refresh(tariff)

    except SQLAlchemyError:

        db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Could not create electricity tariff"
        )

    return tariff


# --------------------------------------------------
# 2. LIST ELECTRICITY TARIFFS
# --------------------------------------------------

@router.get(
    "",
    response_model=list[ElectricityTariffResponse]
)
def list_electricity_tariffs(

    project_id: int,

    db: Session = Depends(get_db),

    current_user=Depends(get_current_user)

):

    get_owned_project(project_id, current_user, db)

    tariffs = db.query(ElectricityTariff).filter(

        ElectricityTariff.project_id == project_id

    ).order_by(

        ElectricityTariff.tariff_id.desc()

    ).all()

    return tariffs


# --------------------------------------------------
# 3. GET SINGLE ELECTRICITY TARIFF
# --------------------------------------------------

@router.get(
    "/{tariff_id}",
    response_model=ElectricityTariffResponse
)
def get_electricity_tariff(

    project_id: int,

    tariff_id: int,

    db: Session = Depends(get_db),

    current_user=Depends(get_current_user)

):

    get_owned_project(project_id, current_user, db)

    tariff = db.query(ElectricityTariff).filter(

        ElectricityTariff.tariff_id == tariff_id,

        ElectricityTariff.project_id == project_id

    ).first()

    if tariff is None:

        raise HTTPException(
            status_code=404,
            detail="Electricity tariff not found"
        )

    return tariff


# --------------------------------------------------
# 4. UPDATE ELECTRICITY TARIFF
# --------------------------------------------------

@router.patch(
    "/{tariff_id}",
    response_model=ElectricityTariffResponse
)
def update_electricity_tariff(

    project_id: int,

    tariff_id: int,

    data: ElectricityTariffUpdate,

    db: Session = Depends(get_db),

    current_user=Depends(get_current_user)

):

    get_owned_project(project_id, current_user, db)

    tariff = db.query(ElectricityTariff).filter(

        ElectricityTariff.tariff_id == tariff_id,

        ElectricityTariff.project_id == project_id

    ).first()

    if tariff is None:

        raise HTTPException(
            status_code=404,
            detail="Electricity tariff not found"
        )

    update_data = data.model_dump(exclude_unset=True)

    if not update_data:

        raise HTTPException(
            status_code=400,
            detail="No fields provided for update"
        )

    # Nullable fields: valid_from and valid_until
    nullable_fields = {"valid_from", "valid_until"}

    for field, value in update_data.items():

        if value is None and field not in nullable_fields:

            raise HTTPException(
                status_code=422,
                detail=f"{field} cannot be null"
            )

    new_start = update_data.get(
        "start_time",
        tariff.start_time
    )

    new_end = update_data.get(
        "end_time",
        tariff.end_time
    )

    new_valid_from = update_data.get(
        "valid_from",
        tariff.valid_from
    )

    new_valid_until = update_data.get(
        "valid_until",
        tariff.valid_until
    )

    validate_tariff_period(
        new_start,
        new_end,
        new_valid_from,
        new_valid_until
    )

    for field, value in update_data.items():

        setattr(tariff, field, value)

    try:

        db.commit()

        db.refresh(tariff)

    except SQLAlchemyError:

        db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Could not update electricity tariff"
        )

    return tariff


# --------------------------------------------------
# 5. DELETE ELECTRICITY TARIFF
# --------------------------------------------------

@router.delete("/{tariff_id}")
def delete_electricity_tariff(

    project_id: int,

    tariff_id: int,

    db: Session = Depends(get_db),

    current_user=Depends(get_current_user)

):

    get_owned_project(project_id, current_user, db)

    tariff = db.query(ElectricityTariff).filter(

        ElectricityTariff.tariff_id == tariff_id,

        ElectricityTariff.project_id == project_id

    ).first()

    if tariff is None:

        raise HTTPException(
            status_code=404,
            detail="Electricity tariff not found"
        )

    try:

        db.delete(tariff)

        db.commit()

    except SQLAlchemyError:

        db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Could not delete electricity tariff"
        )

    return {
        "message": "Electricity tariff deleted successfully",
        "tariff_id": tariff_id
    }
