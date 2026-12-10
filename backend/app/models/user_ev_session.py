
from sqlalchemy import (
    Column,
    Integer,
    DateTime,
    Numeric,
    String,
    ForeignKey,
    func,
)

from app.database.connection import Base
from sqlalchemy.orm import relationship


class UserEVSession(Base):

    __tablename__ = "user_ev_sessions"

    session_id = Column(
        Integer,
        primary_key=True,
        autoincrement=True,
        index=True
    )

    project_id = Column(
        Integer,
        ForeignKey("projects.project_id"),
        nullable=False,
        index=True
    )

    created_by_user_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=False,
        index=True
    )

    arrival_time = Column(
        DateTime(timezone=True),
        nullable=False
    )

    departure_time = Column(
        DateTime(timezone=True),
        nullable=False
    )

    required_energy_kwh = Column(
        Numeric(12, 4),
        nullable=False
    )

    max_charging_power_kw = Column(
        Numeric(12, 4),
        nullable=False
    )

    source = Column(
        String(20),
        nullable=False,
        default="manual"
    )

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False
    )

    # Relationships
    allocations = relationship(
        "ScheduledAllocation",
        back_populates="user_ev_session",
        cascade="all, delete-orphan"
    )

    project = relationship(
    "Project",
    back_populates="sessions"
    )