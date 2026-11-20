
from datetime import datetime, timezone

from sqlalchemy import (
    DateTime,
    ForeignKey,
    Numeric,
)

from decimal import Decimal
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.connection import Base


class EvaluationMetrics(Base):
    __tablename__ = "evaluation_metrics"

    evaluation_metrics_id: Mapped[int] = mapped_column(
        primary_key=True,
        autoincrement=True
    )

    schedule_run_id: Mapped[int] = mapped_column(
        ForeignKey("schedule_runs.schedule_run_id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
        index=True
    )

    baseline_peak_load_kw: Mapped[Decimal] = mapped_column(
        Numeric(12, 4),
        nullable=False
    )

    optimized_peak_load_kw: Mapped[Decimal] = mapped_column(
        Numeric(12, 4),
        nullable=False
    )

    average_waiting_time_hrs: Mapped[Decimal] = mapped_column(
        Numeric(12, 4),
        nullable=False
    )

    deadline_success_rate_pct: Mapped[Decimal] = mapped_column(
        Numeric(7, 4),
        nullable=False
    )

    unmet_energy_kwh: Mapped[Decimal] = mapped_column(
        Numeric(12, 4),
        nullable=False
    )

    evaluated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False
    )

    # Relationships
    schedule_run = relationship(
        "ScheduleRun",
        back_populates="evaluation_metrics"
    )
