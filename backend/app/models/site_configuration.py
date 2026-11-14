
from datetime import datetime, timezone

from sqlalchemy import (
    Boolean,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Text,
)
from decimal import Decimal
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.connection import Base


class SiteConfiguration(Base):
    __tablename__ = "site_configurations"

    site_configuration_id: Mapped[int] = mapped_column(
        primary_key=True,
        autoincrement=True
    )

    project_id: Mapped[int] = mapped_column(
        ForeignKey("projects.project_id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )

    site_name: Mapped[str] = mapped_column(
        String(150),
        nullable=False
    )

    max_site_power_kw: Mapped[Decimal] = mapped_column(
        Numeric(12, 4),
        nullable=False
    )

    max_grid_import_kw: Mapped[Decimal | None] = mapped_column(
        Numeric(12, 4),
        nullable=True
    )

    time_slot_minutes: Mapped[int] = mapped_column(
        Integer,
        default=60,
        nullable=False
    )

    timezone: Mapped[str] = mapped_column(
        String(50),
        default="UTC",
        nullable=False
    )

    is_active: Mapped[bool] = mapped_column(
        Boolean,
        default=True,
        nullable=False
    )

    description: Mapped[str | None] = mapped_column(
        Text,
        nullable=True
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False
    )

    # Relationships
    project = relationship(
        "Project",
        back_populates="site_configurations"
    )
