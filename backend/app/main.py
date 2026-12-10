
from contextlib import asynccontextmanager

from fastapi import FastAPI
from sqlalchemy import text

from app.database.connection import Base, engine

from app.api.routes.auth import router as auth_router
from app.api.routes.user_ev_sessions import router as user_ev_sessions_router
from app.api.routes.site_configurations import router as site_configurations_router
from app.api.routes.electricity_tariffs import router as electricity_tariffs_router
from app.api.routes.schedule_runs import router as schedule_runs_router
from app.api.routes.forecasting import router as forecasting_router
from app.api.routes.optimization import router as optimization_router
from app.api.routes.evaluation import router as evaluation_router
from app.api.routes.exports import router as exports_router
from app.api.routes.projects import router as projects_router
from app.api.routes.dashboard import router as dashboard_router


import app.models.init_models 


@asynccontextmanager
async def lifespan(app: FastAPI):

    # Create database tables
    Base.metadata.create_all(bind=engine)

    yield


app = FastAPI(
    title="GridPilot AI Backend",
    description="EV Charging Optimization Platform",
    version="1.0.0",
    lifespan=lifespan
)


@app.get("/")
def home():
    return {
        "message": "GridPilot AI Backend is running!"
    }


@app.get("/db-check")
def database_check():

    with engine.connect() as connection:
        connection.execute(text("SELECT 1"))

    return {
        "database": "connected",
        "database_name": "gridpilot_db"
    }

app.include_router(
    auth_router,
    prefix="/api"
)

app.include_router(
    user_ev_sessions_router,
    prefix="/api"
)

app.include_router(
    site_configurations_router,
    prefix="/api"
)

app.include_router(
    electricity_tariffs_router,
    prefix="/api"
)

app.include_router(
    schedule_runs_router,
    prefix="/api",
)

app.include_router(
    forecasting_router,
    prefix="/api",
)

app.include_router(
    optimization_router,
    prefix="/api",
)

app.include_router(
    evaluation_router,
    prefix="/api",
)

app.include_router(
    exports_router,
    prefix="/api",
)

app.include_router(
    projects_router, 
    prefix="/api"
)

app.include_router(
    dashboard_router,
    prefix="/api"
)