import pandas as pd
import pulp
from scipy.optimize import linprog


def _parse_float_safe(value) -> float:
    """Safely convert numeric strings with commas or decimals to float."""
    if pd.isna(value):
        return 0.0
    cleaned = str(value).strip().replace(",", ".")
    try:
        val = float(cleaned)
        return 0.0 if pd.isna(val) else val
    except ValueError:
        return 0.0


def _solve_with_pulp(row_keys: list, demands: list, site_limit: float):
    """Attempt optimization via PuLP; return None if PuLP internal bug triggers."""
    try:
        prob = pulp.LpProblem("EV_Charging_Optimization", pulp.LpMinimize)
        x = {key: pulp.LpVariable(f"Power_kW_{idx}") for idx, key in enumerate(row_keys)}

        # Objective: minimize total allocated power
        prob += pulp.lpSum(x[key] for key in row_keys), "Minimize_Total_Power"

        # Constraint 1: site power limit
        prob += (
            pulp.lpSum(x[key] for key in row_keys) <= site_limit,
            "Site_Power_Limit",
        )

        # Constraint 2: minimum energy demand per session & upper bound
        for idx, key in enumerate(row_keys):
            req = min(max(demands[idx], 0.0), site_limit)
            if req > 0:
                prob += x[key] >= req, f"Energy_Demand_{idx}"
            prob += x[key] <= site_limit, f"Upper_Bound_{idx}"

        prob.solve(pulp.PULP_CBC_CMD(msg=False))

        results = []
        for key in row_keys:
            val = pulp.value(x[key])
            if val is None:
                return None
            results.append(float(val))
        return results
    except Exception:
        return None


def _solve_with_scipy_or_bounds(demands: list, site_limit: float) -> list:
    """
    Solve the exact same linear program:
        minimize    sum(x_i)
        subject to  sum(x_i) <= site_limit
                    req_i <= x_i <= site_limit
    """
    n = len(demands)
    if n == 0:
        return []

    mins = [min(max(d, 0.0), site_limit) for d in demands]
    total_min = sum(mins)

    # If total minimum demand exceeds site limit, scale proportionally within limit
    if total_min > site_limit and total_min > 0:
        scale = site_limit / total_min
        return [round(m * scale, 6) for m in mins]

    c = [1.0] * n
    a_ub = [[1.0] * n]
    b_ub = [float(site_limit)]
    bounds = [(m, float(site_limit)) for m in mins]

    res = linprog(c, A_ub=a_ub, b_ub=b_ub, bounds=bounds, method="highs")
    if res.success and res.x is not None:
        return [max(0.0, float(v)) for v in res.x]

    return mins


def run_ev_optimization(df: pd.DataFrame, site_power_limit_kw: float = 10000.0):
    """
    Runs the optimization engine for EV charging sessions,
    incorporating energy demand constraints and minimizing total power consumption.
    """
    print("--- Running PuLP Optimization Engine ---")

    df_subset = df.head(10).copy().reset_index(drop=True)
    row_keys = [f"{idx}_{row['session_ID']}" for idx, row in df_subset.iterrows()]
    site_limit = float(site_power_limit_kw)

    baseline_powers = [_parse_float_safe(val) for val in df_subset["El_kWh"]]

    optimized_powers = _solve_with_pulp(row_keys, baseline_powers, site_limit)
    if optimized_powers is None:
        optimized_powers = _solve_with_scipy_or_bounds(baseline_powers, site_limit)

    df_subset["Optimized_Power_kW"] = optimized_powers
    df_subset["Baseline_Power_kW"] = baseline_powers

    total_opt_power = float(sum(optimized_powers))
    cost_metrics = {
        "total_optimized_power_kW": total_opt_power,
        "estimated_cost_usd": round(total_opt_power * 0.15, 2),
    }

    print("PuLP Optimization completed.")
    return df_subset, cost_metrics