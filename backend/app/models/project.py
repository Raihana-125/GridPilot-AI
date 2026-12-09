
from datetime import datetime
from sqlalchemy import String, DateTime, ForeignKey, func
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database.connection import Base


class Project(Base):

    __tablename__ = "projects"

    project_id: Mapped[int] = mapped_column(
        primary_key=True,
        autoincrement=True
    )

    owner_id: Mapped[int] = mapped_column(
        ForeignKey("users.id"),
        nullable=False,
        index=True
    )

    project_name: Mapped[str] = mapped_column(
        String(150),
        nullable=False
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False
    )

    owner = relationship("User", back_populates="projects")

    sessions = relationship("UserEVSession",
    back_populates="project",
    cascade="all, delete-orphan"
    )

    site_configurations = relationship(
        "SiteConfiguration",
        back_populates="project",
        cascade="all, delete-orphan"
    )

    electricity_tariffs = relationship(
        "ElectricityTariff",
        back_populates="project",
        cascade="all, delete-orphan"
    )

    schedule_runs = relationship(
        "ScheduleRun",
        back_populates="project",
        cascade="all, delete-orphan"
    )
