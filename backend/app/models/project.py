
from datetime import datetime

from sqlalchemy import String, DateTime
from sqlalchemy.orm import Mapped, mapped_column

from app.database.connection import Base


class Project(Base):

    __tablename__ = "projects"

    project_id: Mapped[int] = mapped_column(
        primary_key=True,
        autoincrement=True
    )

    project_name: Mapped[str] = mapped_column(
        String(150),
        nullable=False
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=datetime.utcnow,
        nullable=False
    )
