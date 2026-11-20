
from datetime import date, datetime, time
from decimal import Decimal

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    field_validator,
    model_validator,
)


class ElectricityTariffCreate(BaseModel):

    tariff_name: str = Field(min_length=2, max_length=100)

    start_time: time

    end_time: time

    rate_per_kwh: Decimal = Field(ge=0)

    currency: str = Field(default="USD", min_length=3, max_length=3)

    day_type: str = "all"

    valid_from: date | None = None

    valid_until: date | None = None

    is_active: bool = True

    @field_validator("currency")
    @classmethod
    def validate_currency(cls, value):

        value = value.upper()

        if not value.isalpha():
            raise ValueError(
                "Currency must contain three alphabetic characters"
            )

        return value

    @field_validator("day_type")
    @classmethod
    def validate_day_type(cls, value):

        allowed = ["all", "weekday", "weekend"]

        if value not in allowed:
            raise ValueError(
                "day_type must be all, weekday or weekend"
            )

        return value

    @model_validator(mode="after")
    def validate_tariff_period(self):

        if self.start_time == self.end_time:
            raise ValueError(
                "start_time and end_time cannot be identical"
            )

        if (
            self.valid_from is not None
            and self.valid_until is not None
            and self.valid_until < self.valid_from
        ):
            raise ValueError(
                "valid_until cannot be earlier than valid_from"
            )

        return self


class ElectricityTariffUpdate(BaseModel):

    tariff_name: str | None = Field(
        default=None,
        min_length=2,
        max_length=100
    )

    start_time: time | None = None

    end_time: time | None = None

    rate_per_kwh: Decimal | None = Field(
        default=None,
        ge=0
    )

    currency: str | None = Field(
        default=None,
        min_length=3,
        max_length=3
    )

    day_type: str | None = None

    valid_from: date | None = None

    valid_until: date | None = None

    is_active: bool | None = None

    @field_validator("currency")
    @classmethod
    def validate_currency(cls, value):

        if value is None:
            return value

        value = value.upper()

        if not value.isalpha():
            raise ValueError(
                "Currency must contain three alphabetic characters"
            )

        return value

    @field_validator("day_type")
    @classmethod
    def validate_day_type(cls, value):

        if value is None:
            return value

        if value not in ["all", "weekday", "weekend"]:
            raise ValueError(
                "day_type must be all, weekday or weekend"
            )

        return value


class ElectricityTariffResponse(BaseModel):

    tariff_id: int

    project_id: int

    tariff_name: str

    start_time: time

    end_time: time

    rate_per_kwh: Decimal

    currency: str

    day_type: str

    valid_from: date | None

    valid_until: date | None

    is_active: bool

    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
