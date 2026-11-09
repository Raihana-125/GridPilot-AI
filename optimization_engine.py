import pulp
import pandas as pd


def run_ev_optimization(df, site_power_limit_kw=10000.0):
  print("--- Running PuLP Optimization Engine ---")

 
  df_subset = df.head(10).copy()
  sessions = df_subset["session_ID"].tolist()

 
  prob = pulp.LpProblem("EV_Charging_Optimization", pulp.LpMinimize)

 
  x = pulp.LpVariable.dicts(
      "Power_kW", sessions, lowBound=0, upBound=site_power_limit_kw, cat="Continuous"
  )

  # ১.Reduce power consumption by minimizing the total power used across all sessions
  prob += (
      pulp.lpSum(x[s_id] for s_id in sessions),
      "Minimize_Total_Power_Consumption",
  )

  # ২. Site power limit constraint: Ensure that the total power used does not exceed the site power limit
  prob += (
      pulp.lpSum(x[s_id] for s_id in sessions) <= site_power_limit_kw,
      "Site_Power_Limit_Constraint",
  )

  # Solve the optimization problem
  prob.solve(pulp.PULP_CBC_CMD(msg=False))

  # Collect results
  optimized_powers = []
  for s_id in sessions:
    optimized_powers.append(pulp.value(x[s_id]))

  df_subset["Optimized_Power_kW"] = optimized_powers
  df_subset["Baseline_Power_kW"] = [
      float(str(val).replace(",", ".")) for val in df_subset["El_kWh"]
  ]

  cost_metrics = {
      "total_optimized_power_kW": sum(optimized_powers),
      "estimated_cost_usd": round(sum(optimized_powers) * 0.15, 2),
  }

  print("PuLP Optimization completed.")
  return df_subset, cost_metrics