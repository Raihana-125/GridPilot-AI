
from sqlalchemy import Column, Integer, String, DateTime, Numeric
from sqlalchemy.orm import relationship
from sqlalchemy import ForeignKey 
from app.database.connection import Base


class EVSession(Base):

    __tablename__ = "ev_sessions"

    # Primary Key
    session_id = Column(Integer, primary_key=True, index=True)

    project_id = Column(Integer, ForeignKey("projects.project_id"), nullable=False, index=True)

    garage_id = Column(String(50), nullable=False)
    user_id = Column(String(50), nullable=False)
    user_type = Column(String(30), nullable=False)
    shared_id = Column(String(50), nullable=False)

    # Charging time information
    start_plugin = Column(DateTime, nullable=False)
    start_plugin_hour = Column(Integer, nullable=False)

    end_plugout = Column(DateTime, nullable=False)
    end_plugout_hour = Column(Integer, nullable=False)

    # Charging information
    energy_kwh = Column(Numeric(12, 4), nullable=False)
    duration_hours = Column(Numeric(12, 6), nullable=False)
    max_charging_power_kw = Column(Numeric(12, 4), nullable=True)

    # Time-related features
    month_plugin = Column(String(20), nullable=False)
    weekdays_plugin = Column(String(20), nullable=False)
    plugin_category = Column(String(50), nullable=False)
    duration_category = Column(String(50), nullable=False)

    # Relationships
    allocations = relationship(
        "ScheduledAllocation",
        back_populates="ev_session"
    )

    project = relationship(
        "Project",
        back_populates="sessions"
    )
