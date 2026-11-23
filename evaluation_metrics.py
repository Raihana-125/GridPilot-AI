import ast
from typing import Any
import numpy as np
import pandas as pd


class EvaluationMetrics:

  def __init__(self, interval_hours: float = 1.0):
    self.interval_hours = float(interval_hours)

  def _to_numeric_series(
      self, df: pd.DataFrame, col_name: str, default: float = 0.0
  ) -> pd.Series:
    cleaned = (
        df[col_name]
        .astype(str)
        .str.replace(",", ".", regex=False)
        .str.strip()
    )
    numeric = pd.to_numeric(cleaned, errors="coerce")
    return numeric.fillna(default)

  def _extract_power_series(
      self, df: pd.DataFrame, candidate_cols: list[str]
  ) -> np.ndarray:
    if df is None or df.empty:
      return np.array([], dtype=float)

    for col in candidate_cols:
      if col in df.columns:
        series = (
            df[col]
            .astype(str)
            .str.replace(",", ".", regex=False)
            .str.strip()
        )
        numeric = pd.to_numeric(series, errors="coerce").dropna()
        return numeric.to_numpy(dtype=float)

    return np.array([], dtype=float)

  def _calculate_cost(
      self,
      powers_kw: np.ndarray,
      peak_rate: float,
      off_peak_rate: float,
      peak_hours: set[int] | None = None,
  ) -> float:
    if len(powers_kw) == 0:
      return 0.0

    active_peak_hours = peak_hours if peak_hours is not None else set(range(17, 23))
    total_cost = 0.0

    for idx, power_kw in enumerate(powers_kw):
      energy_kwh = max(float(power_kw), 0.0) * self.interval_hours
      hour_of_day = idx % 24
      rate = peak_rate if hour_of_day in active_peak_hours else off_peak_rate
      total_cost += energy_kwh * rate

    return round(total_cost, 2)

  def _first_active_slot_time(self, raw_schedule: Any) -> pd.Timestamp | None:
    if raw_schedule is None or (isinstance(raw_schedule, float) and np.isnan(raw_schedule)):
      return None

    slot_map: dict[str, Any] | None = None
    if isinstance(raw_schedule, dict):
      slot_map = raw_schedule
    elif isinstance(raw_schedule, str):
      text = raw_schedule.strip()
      if text.startswith("{") and text.endswith("}"):
        try:
          parsed = ast.literal_eval(text)
          if isinstance(parsed, dict):
            slot_map = parsed
        except (ValueError, SyntaxError):
          return None

    if not slot_map:
      return None

    active_times: list[pd.Timestamp] = []
    for k, v in slot_map.items():
      try:
        kw_val = float(v)
      except (TypeError, ValueError):
        continue
      if kw_val > 1e-6:
        ts = pd.to_datetime(k, errors="coerce")
        if pd.notna(ts):
          active_times.append(ts)

    return min(active_times) if active_times else None

  def _calculate_waiting_time_hours(
      self, df: pd.DataFrame
  ) -> tuple[float | None, str]:
    """
    Compute average waiting time in hours from timestamps if available.
    Returns (value_or_none, status_note) without using hardcoded constants.
    """
    if df is None or df.empty:
      return None, "no_session_data"

    if "Arrival_Hour" in df.columns and "Start_Hour" in df.columns:
      arrival = self._to_numeric_series(df, "Arrival_Hour", default=np.nan)
      start = self._to_numeric_series(df, "Start_Hour", default=np.nan)
      valid = arrival.notna() & start.notna()
      if valid.any():
        waits = (start[valid] - arrival[valid]).clip(lower=0.0)
        return round(float(waits.mean()), 2), "computed_from_hours"

    arr_col = next(
        (
            c
            for c in ["arrival_time", "Arrival_Time", "start_time", "Start_Time"]
            if c in df.columns
        ),
        None,
    )
    if arr_col and "Time_Slot_Schedule" in df.columns:
      waits_hours: list[float] = []
      for _, row in df.iterrows():
        arr_ts = pd.to_datetime(row[arr_col], errors="coerce")
        first_charge_ts = self._first_active_slot_time(row["Time_Slot_Schedule"])
        if pd.notna(arr_ts) and first_charge_ts is not None:
          diff_hrs = max(0.0, (first_charge_ts - arr_ts).total_seconds() / 3600.0)
          waits_hours.append(diff_hrs)
      if waits_hours:
        return round(float(np.mean(waits_hours)), 2), "computed_from_schedule_slots"

    return None, "unavailable_missing_timestamp_columns"

  def _calculate_deadline_and_unmet(
      self, df: pd.DataFrame
  ) -> tuple[float | None, float | None, str]:
    """
    Compute deadline success rate (%) and unmet energy (kWh) from required vs
    delivered/allocated energy columns. Returns None if energy columns are absent.
    """
    if df is None or df.empty:
      return None, None, "no_session_data"

    req_col = next(
        (
            c
            for c in [
                "Required_Energy_kWh",
                "Target_Energy_kWh",
                "Energy_kWh",
                "El_kWh",
            ]
            if c in df.columns
        ),
        None,
    )
    deliv_col = next(
        (
            c
            for c in [
                "Delivered_Energy_kWh",
                "Allocated_Energy_kWh",
                "Scheduled_Energy_kWh",
            ]
            if c in df.columns
        ),
        None,
    )

    if req_col is None:
      return None, None, "unavailable_missing_energy_demand_column"

    req = self._to_numeric_series(df, req_col, default=0.0).clip(lower=0.0)

    if deliv_col is not None:
      deliv = self._to_numeric_series(df, deliv_col, default=0.0).clip(lower=0.0)
      source_note = f"computed_from_{req_col}_and_{deliv_col}"
    else:
      power_col = next(
          (
              c
              for c in [
                  "Optimized_Power_kW",
                  "Allocated_Power_kW",
                  "Scheduled_Power_kW",
                  "Power_kW",
              ]
              if c in df.columns
          ),
          None,
      )
      if power_col is None:
        return None, None, "unavailable_missing_delivered_energy_or_power"
      power_kw = self._to_numeric_series(df, power_col, default=0.0).clip(lower=0.0)
      deliv = power_kw * self.interval_hours
      source_note = f"computed_from_{req_col}_and_{power_col}_x_interval"

    unmet_series = (req - deliv).clip(lower=0.0)
    met_mask = unmet_series <= 1e-4
    success_rate = float(met_mask.mean() * 100.0) if len(df) > 0 else None
    total_unmet = float(unmet_series.sum())

    return (
        round(success_rate, 2) if success_rate is not None else None,
        round(total_unmet, 2),
        source_note,
    )

  def evaluate_schedule(
      self,
      df_schedule: pd.DataFrame,
      power_cols: list[str],
      peak_rate: float = 0.28,
      off_peak_rate: float = 0.12,
  ) -> dict:
    powers = self._extract_power_series(df_schedule, power_cols)
    peak_load = float(np.max(powers)) if len(powers) > 0 else 0.0
    estimated_cost = self._calculate_cost(powers, peak_rate, off_peak_rate)
    avg_waiting_hrs, wait_status = self._calculate_waiting_time_hours(df_schedule)
    deadline_success_pct, unmet_energy_kwh, energy_status = (
        self._calculate_deadline_and_unmet(df_schedule)
    )

    return {
        "Peak_Load_kW": round(peak_load, 2),
        "Estimated_Cost": estimated_cost,
        "Average_Waiting_Time_hrs": avg_waiting_hrs,
        "Deadline_Success_Rate_pct": deadline_success_pct,
        "Unmet_Energy_kWh": unmet_energy_kwh,
        "Metric_Sources": {
            "waiting_time": wait_status,
            "energy_and_deadline": energy_status,
        },
    }

  def calculate_all_metrics(
      self,
      df_baseline: pd.DataFrame,
      df_optimized: pd.DataFrame,
      df_fcfs: pd.DataFrame | None = None,
      df_equal_share: pd.DataFrame | None = None,
      peak_rate: float = 0.28,
      off_peak_rate: float = 0.12,
  ) -> dict:
    print("--- Running Advanced Evaluation Metrics ---")

    base_summary = self.evaluate_schedule(
        df_baseline,
        ["Baseline_Power_kW", "El_kWh", "Power_kW"],
        peak_rate=peak_rate,
        off_peak_rate=off_peak_rate,
    )
    opt_summary = self.evaluate_schedule(
        df_optimized,
        ["Allocated_Power_kW", "Optimized_Power_kW", "Power_kW", "El_kWh"],
        peak_rate=peak_rate,
        off_peak_rate=off_peak_rate,
    )

    comparison: dict[str, Any] = {
        "Baseline": base_summary,
        "Optimized": opt_summary,
        "Baseline_Peak_Load_kW": base_summary["Peak_Load_kW"],
        "Optimized_Peak_Load_kW": opt_summary["Peak_Load_kW"],
        "Baseline_Estimated_Cost": base_summary["Estimated_Cost"],
        "Optimized_Estimated_Cost": opt_summary["Estimated_Cost"],
        "Average_Waiting_Time_hrs": opt_summary["Average_Waiting_Time_hrs"],
        "Deadline_Success_Rate_pct": opt_summary["Deadline_Success_Rate_pct"],
        "Unmet_Energy_kWh": opt_summary["Unmet_Energy_kWh"],
    }

    if df_fcfs is not None:
      comparison["FCFS"] = self.evaluate_schedule(
          df_fcfs,
          ["FCFS_Power_kW", "Allocated_Power_kW", "Power_kW", "El_kWh"],
          peak_rate=peak_rate,
          off_peak_rate=off_peak_rate,
      )

    if df_equal_share is not None:
      comparison["Equal_Share"] = self.evaluate_schedule(
          df_equal_share,
          [
              "Equal_Share_Power_kW",
              "Allocated_Power_kW",
              "Power_kW",
              "El_kWh",
          ],
          peak_rate=peak_rate,
          off_peak_rate=off_peak_rate,
      )

    print(
        f" Peak Load (Baseline vs Opt): "
        f"{base_summary['Peak_Load_kW']} kW vs {opt_summary['Peak_Load_kW']} kW"
    )
    print(
        f" Estimated Cost (Baseline vs Opt): "
        f"{base_summary['Estimated_Cost']} vs {opt_summary['Estimated_Cost']}"
    )
    print(
        f" Average Waiting Time: {opt_summary['Average_Waiting_Time_hrs']} hrs"
    )
    print(
        f" Deadline Success Rate: {opt_summary['Deadline_Success_Rate_pct']}%"
    )
    print(f" Unmet Energy: {opt_summary['Unmet_Energy_kWh']} kWh")

    return comparison