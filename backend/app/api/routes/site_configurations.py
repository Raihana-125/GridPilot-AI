
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy.exc import SQLAlchemyError

from app.api.dependencies import get_db, get_current_user

from app.models.project import Project
from app.models.site_configuration import SiteConfiguration

from app.schemas.site_configuration import (
    SiteConfigurationCreate,
    SiteConfigurationUpdate,
    SiteConfigurationResponse,
)


router = APIRouter(
    prefix="/projects/{project_id}/site-configurations",
    tags=["Site Configurations"],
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
# CONFIGURATION VALIDATION
# --------------------------------------------------

def validate_power_limits(max_site_power, max_grid_import):

    if max_site_power <= 0:
        raise HTTPException(
            status_code=422,
            detail="max_site_power_kw must be greater than zero"
        )

    if max_grid_import is not None:

        if max_grid_import <= 0:
            raise HTTPException(
                status_code=422,
                detail="max_grid_import_kw must be greater than zero"
            )

        if max_grid_import > max_site_power:
            raise HTTPException(
                status_code=422,
                detail=(
                    "max_grid_import_kw cannot exceed "
                    "max_site_power_kw"
                )
            )


# --------------------------------------------------
# 1. CREATE SITE CONFIGURATION
# --------------------------------------------------

@router.post(
    "",
    response_model=SiteConfigurationResponse,
    status_code=status.HTTP_201_CREATED
)
def create_site_configuration(

    project_id: int,

    data: SiteConfigurationCreate,

    db: Session = Depends(get_db),

    current_user=Depends(get_current_user)

):

    get_owned_project(project_id, current_user, db)

    configuration = SiteConfiguration(

        project_id=project_id,

        site_name=data.site_name,

        max_site_power_kw=data.max_site_power_kw,

        max_grid_import_kw=data.max_grid_import_kw,

        time_slot_minutes=data.time_slot_minutes,

        timezone=data.timezone,

        is_active=data.is_active,

        description=data.description

    )

    try:

        db.add(configuration)

        db.commit()

        db.refresh(configuration)

    except SQLAlchemyError:

        db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Could not create site configuration"
        )

    return configuration


# --------------------------------------------------
# 2. LIST SITE CONFIGURATIONS
# --------------------------------------------------

@router.get(
    "",
    response_model=list[SiteConfigurationResponse]
)
def list_site_configurations(

    project_id: int,

    db: Session = Depends(get_db),

    current_user=Depends(get_current_user)

):

    get_owned_project(project_id, current_user, db)

    configurations = db.query(SiteConfiguration).filter(

        SiteConfiguration.project_id == project_id

    ).order_by(

        SiteConfiguration.site_configuration_id.desc()

    ).all()

    return configurations


# --------------------------------------------------
# 3. GET SINGLE SITE CONFIGURATION
# --------------------------------------------------

@router.get(
    "/{config_id}",
    response_model=SiteConfigurationResponse
)
def get_site_configuration(

    project_id: int,

    config_id: int,

    db: Session = Depends(get_db),

    current_user=Depends(get_current_user)

):

    get_owned_project(project_id, current_user, db)

    configuration = db.query(SiteConfiguration).filter(

        SiteConfiguration.site_configuration_id == config_id,

        SiteConfiguration.project_id == project_id

    ).first()

    if configuration is None:

        raise HTTPException(
            status_code=404,
            detail="Site configuration not found"
        )

    return configuration


# 4. UPDATE SITE CONFIGURATION

@router.patch(
    "/{config_id}",
    response_model=SiteConfigurationResponse
)
def update_site_configuration(

    project_id: int,

    config_id: int,

    data: SiteConfigurationUpdate,

    db: Session = Depends(get_db),

    current_user=Depends(get_current_user)

):

    get_owned_project(project_id, current_user, db)

    configuration = db.query(SiteConfiguration).filter(

        SiteConfiguration.site_configuration_id == config_id,

        SiteConfiguration.project_id == project_id

    ).first()

    if configuration is None:

        raise HTTPException(
            status_code=404,
            detail="Site configuration not found"
        )

    update_data = data.model_dump(exclude_unset=True)

    if not update_data:

        raise HTTPException(
            status_code=400,
            detail="No fields provided for update"
        )

    if any(value is None for value in update_data.values()):

        raise HTTPException(
            status_code=422,
            detail="Fields cannot be null"
        )

    new_site_power = update_data.get(
        "max_site_power_kw",
        configuration.max_site_power_kw
    )

    new_grid_power = update_data.get(
        "max_grid_import_kw",
        configuration.max_grid_import_kw
    )

    try:

        validate_power_limits(
            new_site_power,
            new_grid_power
        )

    except HTTPException:
        raise

    for field, value in update_data.items():

        setattr(configuration, field, value)

    try:

        db.commit()

        db.refresh(configuration)

    except SQLAlchemyError:

        db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Could not update site configuration"
        )

    return configuration


# 5. DELETE SITE CONFIGURATION

@router.delete("/{config_id}")
def delete_site_configuration(

    project_id: int,

    config_id: int,

    db: Session = Depends(get_db),

    current_user=Depends(get_current_user)

):

    get_owned_project(project_id, current_user, db)

    configuration = db.query(SiteConfiguration).filter(

        SiteConfiguration.site_configuration_id == config_id,

        SiteConfiguration.project_id == project_id

    ).first()

    if configuration is None:

        raise HTTPException(
            status_code=404,
            detail="Site configuration not found"
        )

    try:

        db.delete(configuration)

        db.commit()

    except SQLAlchemyError:

        db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Could not delete site configuration"
        )

    return {
        "message": "Site configuration deleted successfully",
        "config_id": config_id
    }
