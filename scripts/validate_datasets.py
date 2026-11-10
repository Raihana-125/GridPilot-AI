
import pandas as pd
import numpy as np

# 1. Load datasets

cleaned_path = "data/processed/cleaned_ev_sessions.csv"
optimized_path = "data/outputs/optimized_ev_schedule_full.csv"

sessions = pd.read_csv(cleaned_path)
optimized = pd.read_csv(optimized_path)

print("\n --- DATASET VALIDATION --- \n")


# 2. Check required columns

required_session_columns = [
    "session_ID",
    "Garage_ID",
    "User_ID",
    "User_type",
    "Shared_ID",
    "Start_plugin",
    "Start_plugin_hour",
    "End_plugout",
    "End_plugout_hour",
    "El_kWh",
    "Duration_hours",
    "month_plugin",
    "weekdays_plugin",
    "Plugin_category",
    "Duration_category"
]

required_optimized_columns = [
    "session_ID",
    "Optimized_Power_kW"
]

missing_session_columns = [
    col for col in required_session_columns
    if col not in sessions.columns
]

missing_optimized_columns = [
    col for col in required_optimized_columns
    if col not in optimized.columns
]

print("\nMissing columns in cleaned dataset:", missing_session_columns)


print("\nMissing columns in optimized dataset:", missing_optimized_columns)

# Stop if required columns are missing
if missing_session_columns or missing_optimized_columns:
    raise ValueError("Required columns are missing. Check the CSV files.")

# 3. Convert data types

# Convert decimal comma to decimal point
for col in ["El_kWh", "Duration_hours"]:
    sessions[col] = pd.to_numeric(
        sessions[col].astype(str).str.replace(",", ".", regex=False),
        errors="coerce"
    )

# Convert date/time columns
sessions["Start_plugin"] = pd.to_datetime(
    sessions["Start_plugin"], errors="coerce"
)

sessions["End_plugout"] = pd.to_datetime(
    sessions["End_plugout"], errors="coerce"
)

# Convert optimized power
optimized["Optimized_Power_kW"] = pd.to_numeric(
    optimized["Optimized_Power_kW"], errors="coerce"
)

# 4. Check IDs

print("\n --- SESSION ID CHECK --- \n")

print("Cleaned session IDs unique:",
      sessions["session_ID"].is_unique)

print("Optimized session IDs unique:",
      optimized["session_ID"].is_unique)

cleaned_ids = set(sessions["session_ID"].dropna())
optimized_ids = set(optimized["session_ID"].dropna())

missing_from_optimized = cleaned_ids - optimized_ids
extra_in_optimized = optimized_ids - cleaned_ids

print("IDs missing from optimized dataset:",
      len(missing_from_optimized))

print("Extra IDs in optimized dataset:",
      len(extra_in_optimized))


# 5. Check invalid numeric values

print("\n --- NUMERIC VALIDATION --- \n")

print("Invalid energy values:",
      sessions["El_kWh"].isna().sum())

print("Invalid duration values:",
      sessions["Duration_hours"].isna().sum())

print("Invalid optimized power values:",
      optimized["Optimized_Power_kW"].isna().sum())

print("Non-positive energy values:",
      (sessions["El_kWh"] <= 0).sum())

print("Non-positive duration values:",
      (sessions["Duration_hours"] <= 0).sum())

print("Negative optimized power values:",
      (optimized["Optimized_Power_kW"] < 0).sum())

print("Infinite optimized power values:",
      np.isinf(optimized["Optimized_Power_kW"]).sum())


# 6. Check date/time values

print("\n --- DATE/TIME VALIDATION --- \n")

print("Invalid start dates:",sessions["Start_plugin"].isna().sum())

print("Invalid end dates:",sessions["End_plugout"].isna().sum())

invalid_time_order = (
    sessions["End_plugout"] < sessions["Start_plugin"]
)

print("End before start:",invalid_time_order.sum())


# 7. Check row counts and duplicates

print("\n --- FINAL SUMMARY --- \n")

print("Cleaned dataset rows:", len(sessions))
print("Optimized dataset rows:", len(optimized))
print("Cleaned duplicate rows:",sessions.duplicated().sum())
print("Optimized duplicate rows:",optimized.duplicated().sum())

print("\nConverted data types:")
print(sessions.dtypes)

print("\nOptimized data types:")
print(optimized.dtypes)
