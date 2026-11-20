
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import (
    DateTime,
    ForeignKey,
    Integer,
    JSON,
    Numeric,
    String,
)

from decimal import Decimal
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.connection import Base


class ForecastResult(Base):
    __tablename__ = "forecast_results"

    forecast_result_id: Mapped[int] = mapped_column(
        primary_key=True,
        autoincrement=True
    )

    schedule_run_id: Mapped[int] = mapped_column(
        ForeignKey("schedule_runs.schedule_run_id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )

    model_name: Mapped[str] = mapped_column(
        String(150),
        nullable=False
    )

    forecast_horizon: Mapped[int] = mapped_column(
        Integer,
        nullable=False
    )

    forecasted_demand_kw: Mapped[list[float]] = mapped_column(
        JSON,
        nullable=False
    )

    mae: Mapped[Decimal | None] = mapped_column(
        Numeric(12, 6),
        nullable=True
    )

    rmse: Mapped[Decimal | None] = mapped_column(
        Numeric(12, 6),
        nullable=True
    )

    generated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False
    )

    # Relationships
    schedule_run = relationship(
        "ScheduleRun",
        back_populates="forecast_results"
    )
