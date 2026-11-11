
from sqlalchemy import (
    Column,
    BigInteger,
    String,
    DateTime,
    Numeric,
    Integer,
    func
)

from sqlalchemy.orm import relationship

from app.database.connection import Base


class ScheduleRun(Base):

    __tablename__ = "schedule_runs"

    run_id = Column(BigInteger, primary_key=True, autoincrement=True)

    # Application execution status
    run_status = Column(
        String(20),
        nullable=False,
        default="completed"
    )

    # Status returned by optimization solver
    solver_status = Column(String(30), nullable=True)

    # SESSION, TIME_SLOT, or MIXED
    allocation_granularity = Column(
        String(20),
        nullable=False
    )

    # Optional summary information
    total_sessions = Column(Integer, nullable=True)

    total_energy_kwh = Column(Numeric(14, 4), nullable=True)

    total_cost = Column(Numeric(14, 4), nullable=True)

    peak_power_kw = Column(Numeric(12, 4), nullable=True)

    created_at = Column(
        DateTime,
        nullable=False,
        server_default=func.now()
    )

    # Relationship with allocations
    allocations = relationship(
        "ScheduledAllocation",
        back_populates="schedule_run",
        cascade="all, delete-orphan"
    )
