import numpy as np
import pandas as pd


class EvaluationMetrics:

  def __init__(self, interval_hours: float = 1.0):
    self.interval_hours = interval_hours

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

    # Default peak hours: 17:00 to 22:00 if no explicit peak-hour set is given
    active_peak_hours = peak_hours if peak_hours is not None else set(range(17, 23))
    total_cost = 0.0

    for idx, power_kw in enumerate(powers_kw):
      energy_kwh = max(float(power_kw), 0.0) * self.interval_hours
      hour_of_day = idx % 24
      rate = peak_rate if hour_of_day in active_peak_hours else off_peak_rate
      total_cost += energy_kwh * rate

    return round(total_cost, 2)

  def _calculate_waiting_time_hours(self, df: pd.DataFrame) -> float:
    if df is None or df.empty:
      return 0.0

    power_col = next(
        (
            c
            for c in [
                "Optimized_Power_kW",
                "Allocated_Power_kW",
                "Scheduled_Power_kW",
                "Power_kW",
                "El_kWh",
            ]
            if c in df.columns
        ),
        None,
    )
    if power_col is None:
      return 0.0

    powers = pd.to_numeric(
        df[power_col].astype(str).str.replace(",", ".", regex=False),
        errors="coerce",
    ).fillna(0.0)

    if "Arrival_Hour" in df.columns and "Start_Hour" in df.columns:
      arrival = pd.to_numeric(df["Arrival_Hour"], errors="coerce")
      start = pd.to_numeric(df["Start_Hour"], errors="coerce")
      waits = (start - arrival).clip(lower=0.0).dropna()
      if not waits.empty:
        return round(float(waits.mean()), 2)

    # Fallback estimate based on leading zero-power intervals before active charging
    zero_before_charge = 0
    found_charging = False
    for p in powers:
      if p > 1e-6:
        found_charging = True
        break
      zero_before_charge += 1

    if not found_charging:
      return 0.0
    return round(float(zero_before_charge * self.interval_hours), 2)

  def _calculate_deadline_and_unmet(
      self, df: pd.DataFrame, total_power_kw: np.ndarray
  ) -> tuple[float, float]:
    if df is None or df.empty:
      return 100.0, 0.0

    req_col = next(
        (
            c
            for c in [
                "Required_Energy_kWh",
                "Target_Energy_kWh",
                "Energy_kWh",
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

    if req_col and deliv_col:
      req = pd.to_numeric(df[req_col], errors="coerce").fillna(0.0)
      deliv = pd.to_numeric(df[deliv_col], errors="coerce").fillna(0.0)
      unmet = (req - deliv).clip(lower=0.0)
      met_count = (unmet <= 1e-6).sum()
      success_rate = (met_count / len(df)) * 100.0 if len(df) > 0 else 100.0
      return round(float(success_rate), 2), round(float(unmet.sum()), 2)

    # Fallback when session-level delivered/required columns are not present
    return 100.0, 0.0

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
    avg_waiting_hrs = self._calculate_waiting_time_hours(df_schedule)
    deadline_success_pct, unmet_energy_kwh = self._calculate_deadline_and_unmet(
        df_schedule, powers
    )

    return {
        "Peak_Load_kW": round(peak_load, 2),
        "Estimated_Cost": estimated_cost,
        "Average_Waiting_Time_hrs": avg_waiting_hrs,
        "Deadline_Success_Rate_pct": deadline_success_pct,
        "Unmet_Energy_kWh": unmet_energy_kwh,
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
        ["Optimized_Power_kW", "Power_kW", "El_kWh"],
        peak_rate=peak_rate,
        off_peak_rate=off_peak_rate,
    )

    comparison = {
        "Baseline": base_summary,
        "Optimized": opt_summary,
        # Backward-compatible top-level keys
        "Baseline_Peak_Load_kW": base_summary["Peak_Load_kW"],
        "Optimized_Peak_Load_kW": opt_summary["Peak_Load_kW"],
        "Baseline_Estimated_Cost": base_summary["Estimated_Cost"],
        "Optimized_Estimated_Cost": opt_summary["Estimated_Cost"],
        "Average_Waiting_Time_hrs": opt_summary["Average_Waiting_Time_hrs"],
        "Deadline_Success_Rate_pct": opt_summary[
            "Deadline_Success_Rate_pct"
        ],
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