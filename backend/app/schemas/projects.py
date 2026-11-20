from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field


class ProjectCreate(BaseModel):
    project_name: str = Field(min_length=2, max_length=150)


class ProjectUpdate(BaseModel):
    project_name: str = Field(min_length=2, max_length=150)


class ProjectResponse(BaseModel):
    project_id: int
    owner_id: int
    project_name: str
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)