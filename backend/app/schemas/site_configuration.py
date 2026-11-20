
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, model_validator
from pydantic import BaseModel, ConfigDict, Field, ConfigDict, model_validator

class SiteConfigurationCreate(BaseModel):

    site_name: str = Field(min_length=2, max_length=150)

    max_site_power_kw: Decimal = Field(gt=0)

    max_grid_import_kw: Decimal | None = Field(
        default=None,
        gt=0
    )

    time_slot_minutes: int = Field(default=60, gt=0, le=1440)

    timezone: str = Field(default="UTC", min_length=1, max_length=50)

    is_active: bool = True

    description: str | None = None

    @model_validator(mode="after")
    def validate_power_limits(self):

        if (
            self.max_grid_import_kw is not None
            and self.max_grid_import_kw > self.max_site_power_kw
        ):
            raise ValueError(
                "max_grid_import_kw cannot exceed max_site_power_kw"
            )

        return self


class SiteConfigurationUpdate(BaseModel):

    site_name: str | None = Field(
        default=None,
        min_length=2,
        max_length=150
    )

    max_site_power_kw: Decimal | None = Field(
        default=None,
        gt=0
    )

    max_grid_import_kw: Decimal | None = Field(
        default=None,
        gt=0
    )

    time_slot_minutes: int | None = Field(
        default=None,
        gt=0,
        le=1440
    )

    timezone: str | None = Field(
        default=None,
        min_length=1,
        max_length=50
    )

    is_active: bool | None = None

    description: str | None = None


class SiteConfigurationResponse(BaseModel):

    site_configuration_id: int

    project_id: int

    site_name: str

    max_site_power_kw: Decimal

    max_grid_import_kw: Decimal | None

    time_slot_minutes: int

    timezone: str

    is_active: bool

    description: str | None

    created_at: datetime

    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
