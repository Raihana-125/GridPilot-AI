from sqlalchemy import (
    Column,
    BigInteger,
    Integer,
    String,
    DateTime,
    Numeric,
    ForeignKey,
    UniqueConstraint,
)

from sqlalchemy.orm import relationship

from app.database.connection import Base


class ScheduledAllocation(Base):

    __tablename__ = "scheduled_allocations"

    __table_args__ = (
        UniqueConstraint(
            "schedule_run_id",
            "session_id",
            "slot_index",
            "allocation_type",
            name="uq_run_session_slot_type",
        ),
    )

    allocation_id = Column(
        BigInteger,
        primary_key=True,
        autoincrement=True,
    )

    # Foreign Keys
    schedule_run_id = Column(
        Integer,
        ForeignKey(
            "schedule_runs.schedule_run_id",
            ondelete="CASCADE",
        ),
        nullable=False,
        index=True,
    )

    session_id = Column(
        Integer,
        ForeignKey("user_ev_sessions.session_id"),
        nullable=False,
        index=True,
    )

    # Allocation structure
    slot_index = Column(
        Integer,
        nullable=False,
        default=0,
    )

    allocation_type = Column(
        String(20),
        nullable=False,
    )

    # Slot timestamps
    slot_start = Column(
        DateTime,
        nullable=True,
    )

    slot_end = Column(
        DateTime,
        nullable=True,
    )

    # Allocated power
    optimized_power_kw = Column(
        Numeric(12, 4),
        nullable=False,
    )

    # Energy delivered during this slot
    allocated_energy_kwh = Column(
        Numeric(12, 4),
        nullable=True,
    )

    # Relationships
    user_ev_session = relationship(
        "UserEVSession",
        back_populates="allocations",
    )

    schedule_run = relationship(
        "ScheduleRun",
        back_populates="allocations",
    )