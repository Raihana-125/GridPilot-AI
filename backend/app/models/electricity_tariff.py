
from datetime import date, datetime, time, timezone

from decimal import Decimal

from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    ForeignKey,
    Numeric,
    String,
    Time,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.connection import Base


class ElectricityTariff(Base):
    __tablename__ = "electricity_tariffs"

    tariff_id: Mapped[int] = mapped_column(
        primary_key=True,
        autoincrement=True
    )

    project_id: Mapped[int] = mapped_column(
        ForeignKey("projects.project_id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )

    tariff_name: Mapped[str] = mapped_column(
        String(100),
        nullable=False
    )

    start_time: Mapped[time] = mapped_column(
        Time,
        nullable=False
    )

    end_time: Mapped[time] = mapped_column(
        Time,
        nullable=False
    )

    rate_per_kwh: Mapped[Decimal] = mapped_column(
        Numeric(12, 6),
        nullable=False
    )

    currency: Mapped[str] = mapped_column(
        String(3),
        default="USD",
        nullable=False
    )

    day_type: Mapped[str] = mapped_column(
        String(20),
        default="all",
        nullable=False
    )

    valid_from: Mapped[date | None] = mapped_column(
        Date,
        nullable=True
    )

    valid_until: Mapped[date | None] = mapped_column(
        Date,
        nullable=True
    )

    is_active: Mapped[bool] = mapped_column(
        Boolean,
        default=True,
        nullable=False
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False
    )

    # Relationships
    project = relationship(
        "Project",
        back_populates="electricity_tariffs"
    )
