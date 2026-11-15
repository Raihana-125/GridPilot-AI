import pulp
import pandas as pd


def run_ev_optimization(df, site_power_limit_kw=10000.0):
    """
    Runs the PuLP optimization engine for EV charging sessions,
    incorporating energy demand constraints and minimizing total power consumption.
    """
    print("--- Running PuLP Optimization Engine ---")

    df_subset = df.head(10).copy()
    sessions = df_subset["session_ID"].tolist()

    prob = pulp.LpProblem("EV_Charging_Optimization", pulp.LpMinimize)

    # Decision variables: Power allocated to each session
    x = pulp.LpVariable.dicts(
        "Power_kW", sessions, lowBound=0, upBound=site_power_limit_kw, cat="Continuous"
    )

    # 1. Objective: Minimize total power consumption across all sessions
    prob += (
        pulp.lpSum(x[s_id] for s_id in sessions),
        "Minimize_Total_Power_Consumption",
    )

    # 2. Site power limit constraint: Ensure total power does not exceed the limit
    prob += (
        pulp.lpSum(x[s_id] for s_id in sessions) <= site_power_limit_kw,
        "Site_Power_Limit_Constraint",
    )

    # 3. Energy Demand Constraint: Ensure each session meets its required energy (El_kWh)
    for idx, row in df_subset.iterrows():
        s_id = row["session_ID"]
        # Handle commas or string values safely for energy conversion
        raw_energy = str(row["El_kWh"]).replace(",", ".")
        required_energy = float(raw_energy) if raw_energy.replace('.', '', 1).isdigit() else 0.0
        
        # If demand is greater than zero, enforce the minimum required energy threshold
        if required_energy > 0:
            prob += x[s_id] >= min(required_energy, site_power_limit_kw), f"Energy_Demand_{s_id}"

    # Solve the optimization problem using CBC solver
    prob.solve(pulp.PULP_CBC_CMD(msg=False))

    # Collect optimization results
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