
from pathlib import Path

import pandas as pd


# GridPilotAI project root
PROJECT_ROOT = Path(__file__).resolve().parents[3]

HISTORICAL_CSV_PATH = (
    PROJECT_ROOT
    / "data"
    / "processed"
    / "formatted_ev_sessions.csv"
)


def load_historical_dataset():

    if not HISTORICAL_CSV_PATH.exists():
        raise FileNotFoundError(
            f"Historical dataset not found: {HISTORICAL_CSV_PATH}"
        )

    df = pd.read_csv(HISTORICAL_CSV_PATH)

    required_columns = [
        "Start_plugin",
        "End_plugout",
        "El_kWh",
        "Duration_hours",
    ]

    missing = [
        column
        for column in required_columns
        if column not in df.columns
    ]

    if missing:
        raise ValueError(
            f"Historical dataset is missing columns: {missing}"
        )

    df["Start_plugin"] = pd.to_datetime(
        df["Start_plugin"],
        errors="coerce"
    )

    df["End_plugout"] = pd.to_datetime(
        df["End_plugout"],
        errors="coerce"
    )

    df["El_kWh"] = pd.to_numeric(
        df["El_kWh"],
        errors="coerce"
    )

    df["Duration_hours"] = pd.to_numeric(
        df["Duration_hours"],
        errors="coerce"
    )

    df = df.dropna(
        subset=[
            "Start_plugin",
            "End_plugout",
            "El_kWh",
            "Duration_hours",
        ]
    )

    return df
