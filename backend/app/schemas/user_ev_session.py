
from datetime import datetime
from decimal import Decimal

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    model_validator,
)


class UserEVSessionCreate(BaseModel):

    arrival_time: datetime

    departure_time: datetime

    required_energy_kwh: Decimal = Field(gt=0)

    max_charging_power_kw: Decimal = Field(gt=0)

    @model_validator(mode="after")
    def validate_session(self):

        if self.arrival_time.tzinfo is None:
            raise ValueError(
                "arrival_time must include timezone offset"
            )

        if self.departure_time.tzinfo is None:
            raise ValueError(
                "departure_time must include timezone offset"
            )

        if self.departure_time <= self.arrival_time:
            raise ValueError(
                "departure_time must be after arrival_time"
            )

        duration_hours = (
            self.departure_time - self.arrival_time
        ).total_seconds() / 3600

        available_energy = (
            float(self.max_charging_power_kw) * duration_hours
        )

        if float(self.required_energy_kwh) > available_energy:
            raise ValueError(
                "Required energy cannot exceed max charging power "
                "multiplied by the available charging duration"
            )

        return self


# New schema for PATCH requests
class UserEVSessionUpdate(BaseModel):

    arrival_time: datetime | None = None

    departure_time: datetime | None = None

    required_energy_kwh: Decimal | None = Field(
        default=None,
        gt=0
    )

    max_charging_power_kw: Decimal | None = Field(
        default=None,
        gt=0
    )


class UserEVSessionResponse(BaseModel):

    session_id: int
    project_id: int
    created_by_user_id: int

    arrival_time: datetime
    departure_time: datetime

    required_energy_kwh: Decimal
    max_charging_power_kw: Decimal

    source: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
