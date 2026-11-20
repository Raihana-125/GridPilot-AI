
from datetime import datetime, timezone

from sqlalchemy import (
    DateTime,
    ForeignKey,
    Integer,
    JSON,
    Numeric,
    String,
    Text,
)
from decimal import Decimal
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.connection import Base


class ScheduleRun(Base):
    __tablename__ = "schedule_runs"

    schedule_run_id: Mapped[int] = mapped_column(
        primary_key=True,
        autoincrement=True
    )

    project_id: Mapped[int] = mapped_column(
        ForeignKey("projects.project_id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )

    run_name: Mapped[str | None] = mapped_column(
        String(150),
        nullable=True
    )

    status: Mapped[str] = mapped_column(
        String(20),
        default="pending",
        nullable=False,
        index=True
    )

    started_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True
    )

    completed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True
    )

    total_optimized_power_kw: Mapped[Decimal | None] = mapped_column(
        Numeric(14, 4),
        nullable=True
    )

    estimated_cost_usd: Mapped[Decimal | None] = mapped_column(
        Numeric(14, 4),
        nullable=True
    )

    error_message: Mapped[str | None] = mapped_column(
        Text,
        nullable=True
    )

    input_snapshot: Mapped[dict | None] = mapped_column(
        JSON,
        nullable=True
    )

    result_summary: Mapped[dict | None] = mapped_column(
        JSON,
        nullable=True
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False
    )

    # Relationships

    project = relationship(
        "Project",
        back_populates="schedule_runs"
    )

    forecast_results = relationship(
        "ForecastResult",
        back_populates="schedule_run",
        cascade="all, delete-orphan"
    )

    evaluation_metrics = relationship(
        "EvaluationMetrics",
        back_populates="schedule_run",
        uselist=False,
        cascade="all, delete-orphan"
    )

    allocations = relationship(
        "ScheduledAllocation",
        back_populates="schedule_run",
        cascade="all, delete-orphan"
    )