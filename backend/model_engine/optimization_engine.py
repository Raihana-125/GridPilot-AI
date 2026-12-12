from datetime import datetime
from typing import Any, Dict, List, Optional, Tuple
import numpy as np
import pandas as pd
import pulp
from scipy.optimize import linprog


def _parse_float_safe(value: Any, default: float = 0.0) -> float:
    """Safely convert numeric values or comma/dot strings to float."""
    if value is None or pd.isna(value):
        return default
    if isinstance(value, (int, float, np.number)):
        val = float(value)
        return default if np.isnan(val) or np.isinf(val) else val
    cleaned = str(value).strip().replace(",", ".")
    if not cleaned:
        return default
    try:
        val = float(cleaned)
        return default if np.isnan(val) or np.isinf(val) else val
    except ValueError:
        return default


def _parse_time_safe(value: Any) -> Optional[pd.Timestamp]:
    """Parse timestamp strings or datetime objects safely."""
    if value is None or pd.isna(value):
        return None
    if isinstance(value, pd.Timestamp):
        return value if not pd.isna(value) else None
    if isinstance(value, datetime):
        return pd.Timestamp(value)
    text = str(value).strip()
    if not text:
        return None
    parsed = pd.to_datetime(text, errors="coerce")
    if pd.isna(parsed):
        return None
    return parsed


def _slot_tariff_rate(
    slot_start: pd.Timestamp,
    peak_rate: float,
    off_peak_rate: float,
    peak_hours: Tuple[int, ...] = (17, 18, 19, 20, 21, 22),
) -> float:
    """Return $/kWh rate based on whether the slot start hour falls in peak hours."""
    return peak_rate if int(slot_start.hour) in peak_hours else off_peak_rate


def _prepare_sessions_and_slots(
    df: pd.DataFrame,
    default_max_power_kw: float,
    default_duration_hours: float,
    slot_hours: float,
    peak_rate: float,
    off_peak_rate: float,
) -> Tuple[List[Dict[str, Any]], List[pd.Timestamp], List[float]]:
    """
    Build normalized session records and discrete time slots from arrival_time
    and departure_time (with safe fallbacks when timestamps/power are missing).
    """
    n_rows = len(df)
    if n_rows == 0:
        return [], [], []

    raw_records: List[Dict[str, Any]] = []
    valid_starts: List[pd.Timestamp] = []
    valid_ends: List[pd.Timestamp] = []

    for idx, (_, row) in enumerate(df.iterrows()):
        session_id = (
            str(row["session_ID"]).strip()
            if "session_ID" in df.columns and pd.notna(row["session_ID"])
            else f"session_{idx}"
        )
        energy_kwh = max(0.0, _parse_float_safe(row.get("El_kWh"), default=0.0))

        max_power_kw = 0.0
        for col in ("max_charging_power_kw", "Max_Power_kW", "power_kw", "Power_kW"):
            if col in df.columns:
                parsed_p = _parse_float_safe(row.get(col), default=-1.0)
                if parsed_p > 0:
                    max_power_kw = parsed_p
                    break
        if max_power_kw <= 0:
            max_power_kw = default_max_power_kw

        arr_ts = None
        for col in ("arrival_time", "Arrival_Time", "start_time", "Start_Time"):
            if col in df.columns:
                arr_ts = _parse_time_safe(row.get(col))
                if arr_ts is not None:
                    break

        dep_ts = None
        for col in ("departure_time", "Departure_Time", "end_time", "End_Time"):
            if col in df.columns:
                dep_ts = _parse_time_safe(row.get(col))
                if dep_ts is not None:
                    break

        if arr_ts is not None:
            valid_starts.append(arr_ts)
        if dep_ts is not None:
            valid_ends.append(dep_ts)

        raw_records.append(
            {
                "idx": idx,
                "row_key": f"{idx}_{session_id}",
                "session_id": session_id,
                "energy_kwh": energy_kwh,
                "max_power_kw": max_power_kw,
                "arr_ts": arr_ts,
                "dep_ts": dep_ts,
            }
        )

    base_start = (
        min(valid_starts).floor(f"{int(round(slot_hours * 60))}min")
        if valid_starts
        else pd.Timestamp("2026-01-01 00:00:00")
    )
    max_end = max(valid_ends) if valid_ends else (base_start + pd.Timedelta(hours=24))
    if max_end <= base_start:
        max_end = base_start + pd.Timedelta(hours=24)

    step = pd.Timedelta(minutes=max(1, int(round(slot_hours * 60))))
    slots: List[pd.Timestamp] = []
    cur = base_start
    while cur < max_end:
        slots.append(cur)
        cur = cur + step
    if not slots:
        slots = [base_start]

    slot_rates = [
        _slot_tariff_rate(s, peak_rate=peak_rate, off_peak_rate=off_peak_rate)
        for s in slots
    ]

    sessions: List[Dict[str, Any]] = []
    for rec in raw_records:
        arr_ts = rec["arr_ts"]
        dep_ts = rec["dep_ts"]

        if arr_ts is None:
            arr_ts = base_start
        if dep_ts is None or dep_ts <= arr_ts:
            dep_ts = arr_ts + pd.Timedelta(hours=default_duration_hours)

        active_indices: List[int] = []
        for t_idx, s_start in enumerate(slots):
            s_end = s_start + step
            if s_start < dep_ts and s_end > arr_ts:
                active_indices.append(t_idx)

        if not active_indices:
            # Fallback to nearest slot so a positive demand still has a valid window
            diffs = [abs((s - arr_ts).total_seconds()) for s in slots]
            active_indices = [int(np.argmin(diffs))]

        sessions.append(
            {
                "idx": rec["idx"],
                "row_key": rec["row_key"],
                "session_id": rec["session_id"],
                "energy_kwh": rec["energy_kwh"],
                "max_power_kw": rec["max_power_kw"],
                "active_slots": active_indices,
            }
        )

    return sessions, slots, slot_rates


def _solve_time_slot_pulp(
    sessions: List[Dict[str, Any]],
    num_slots: int,
    slot_rates: List[float],
    site_limit_kw: float,
    slot_hours: float,
    unmet_penalty_per_kwh: float = 150.0,
    peak_penalty_per_kw: float = 0.05,
) -> Optional[Tuple[np.ndarray, np.ndarray]]:
    """
    Solve time-slot EV charging optimization using PuLP.
    Returns (p_matrix [n_sessions, num_slots], unmet_energy [n_sessions]) or None.
    """
    try:
        n_sess = len(sessions)
        if n_sess == 0 or num_slots == 0:
            return np.zeros((n_sess, num_slots)), np.zeros(n_sess)

        prob = pulp.LpProblem("EV_TimeSlot_Charging_Optimization", pulp.LpMinimize)

        p_vars: Dict[Tuple[int, int], pulp.LpVariable] = {}
        for i, sess in enumerate(sessions):
            cap = min(max(sess["max_power_kw"], 0.0), site_limit_kw)
            for t in sess["active_slots"]:
                p_vars[(i, t)] = pulp.LpVariable(
                    f"p_{i}_{t}", lowBound=0.0, upBound=cap
                )

        unmet_vars = {
            i: pulp.LpVariable(f"unmet_kwh_{i}", lowBound=0.0)
            for i in range(n_sess)
        }
        peak_kw_var = pulp.LpVariable("site_peak_kw", lowBound=0.0, upBound=site_limit_kw)

        # Energy balance per session: delivered_kwh + unmet_kwh >= required_kwh
        for i, sess in enumerate(sessions):
            req_kwh = max(0.0, sess["energy_kwh"])
            delivered_expr = pulp.lpSum(
                p_vars[(i, t)] * slot_hours for t in sess["active_slots"]
            )
            prob += (
                delivered_expr + unmet_vars[i] >= req_kwh,
                f"Energy_Balance_{i}",
            )

        # Site power limit & peak tracking per time slot
        for t in range(num_slots):
            active_in_t = [p_vars[(i, t)] for i in range(n_sess) if (i, t) in p_vars]
            if active_in_t:
                slot_load = pulp.lpSum(active_in_t)
                prob += slot_load <= site_limit_kw, f"Site_Limit_{t}"
                prob += slot_load <= peak_kw_var, f"Peak_Track_{t}"

        # Objective: minimize electricity cost + unmet energy penalty + peak load penalty
        energy_cost_expr = pulp.lpSum(
            p_vars[(i, t)] * slot_hours * slot_rates[t]
            for i, sess in enumerate(sessions)
            for t in sess["active_slots"]
        )
        unmet_cost_expr = pulp.lpSum(
            unmet_penalty_per_kwh * unmet_vars[i] for i in range(n_sess)
        )
        peak_cost_expr = peak_penalty_per_kw * peak_kw_var

        prob += (
            energy_cost_expr + unmet_cost_expr + peak_cost_expr,
            "Total_Charging_Objective",
        )

        status = prob.solve(pulp.PULP_CBC_CMD(msg=False))
        if pulp.LpStatus[status] not in ("Optimal", "Feasible"):
            return None

        p_matrix = np.zeros((n_sess, num_slots), dtype=float)
        for (i, t), var in p_vars.items():
            val = pulp.value(var)
            if val is None:
                return None
            p_matrix[i, t] = max(0.0, float(val))

        unmet_arr = np.zeros(n_sess, dtype=float)
        for i, sess in enumerate(sessions):
            delivered = float(np.sum(p_matrix[i, :]) * slot_hours)
            unmet_arr[i] = max(0.0, sess["energy_kwh"] - delivered)

        return p_matrix, unmet_arr
    except Exception:
        return None


def _solve_time_slot_scipy_or_heuristic(
    sessions: List[Dict[str, Any]],
    num_slots: int,
    slot_rates: List[float],
    site_limit_kw: float,
    slot_hours: float,
    unmet_penalty_per_kwh: float = 150.0,
    peak_penalty_per_kw: float = 0.05,
) -> Tuple[np.ndarray, np.ndarray]:
    """
    Fallback LP solver using scipy.optimize.linprog with the same time-slot,
    session window, power cap, and site limit constraints.
    """
    n_sess = len(sessions)
    if n_sess == 0 or num_slots == 0:
        return np.zeros((n_sess, num_slots)), np.zeros(n_sess)

    var_map: Dict[Tuple[int, int], int] = {}
    var_idx = 0
    for i, sess in enumerate(sessions):
        for t in sess["active_slots"]:
            var_map[(i, t)] = var_idx
            var_idx += 1

    num_p = var_idx
    unmet_offset = num_p
    peak_idx = num_p + n_sess
    total_vars = peak_idx + 1

    c = np.zeros(total_vars, dtype=float)
    bounds: List[Tuple[float, Optional[float]]] = []

    for i, sess in enumerate(sessions):
        cap = min(max(sess["max_power_kw"], 0.0), site_limit_kw)
        for t in sess["active_slots"]:
            idx = var_map[(i, t)]
            c[idx] = slot_hours * slot_rates[t]
            bounds.append((0.0, cap))

    for i in range(n_sess):
        c[unmet_offset + i] = unmet_penalty_per_kwh
        bounds.append((0.0, None))

    c[peak_idx] = peak_penalty_per_kw
    bounds.append((0.0, float(site_limit_kw)))

    ub_rows: List[List[float]] = []
    ub_rhs: List[float] = []

    # 1) -sum_t(slot_hours * p_{i,t}) - unmet_i <= -req_kwh_i
    for i, sess in enumerate(sessions):
        row = [0.0] * total_vars
        for t in sess["active_slots"]:
            row[var_map[(i, t)]] = -slot_hours
        row[unmet_offset + i] = -1.0
        ub_rows.append(row)
        ub_rhs.append(-max(0.0, sess["energy_kwh"]))

    # 2) sum_i p_{i,t} <= site_limit_kw  and  sum_i p_{i,t} - peak <= 0
    for t in range(num_slots):
        active_indices = [var_map[(i, t)] for i in range(n_sess) if (i, t) in var_map]
        if active_indices:
            row_lim = [0.0] * total_vars
            row_pk = [0.0] * total_vars
            for idx in active_indices:
                row_lim[idx] = 1.0
                row_pk[idx] = 1.0
            row_pk[peak_idx] = -1.0
            ub_rows.append(row_lim)
            ub_rhs.append(float(site_limit_kw))
            ub_rows.append(row_pk)
            ub_rhs.append(0.0)

    if ub_rows:
        res = linprog(
            c,
            A_ub=np.array(ub_rows, dtype=float),
            b_ub=np.array(ub_rhs, dtype=float),
            bounds=bounds,
            method="highs",
        )
        if res.success and res.x is not None:
            sol = res.x
            p_matrix = np.zeros((n_sess, num_slots), dtype=float)
            for (i, t), idx in var_map.items():
                p_matrix[i, t] = max(0.0, float(sol[idx]))
            unmet_arr = np.array(
                [
                    max(
                        0.0,
                        sessions[i]["energy_kwh"]
                        - float(np.sum(p_matrix[i, :]) * slot_hours),
                    )
                    for i in range(n_sess)
                ],
                dtype=float,
            )
            return p_matrix, unmet_arr

    # Deterministic greedy fallback if LP solver does not converge
    p_matrix = np.zeros((n_sess, num_slots), dtype=float)
    slot_used = np.zeros(num_slots, dtype=float)
    for i, sess in enumerate(sessions):
        rem_kwh = max(0.0, sess["energy_kwh"])
        cap = min(max(sess["max_power_kw"], 0.0), site_limit_kw)
        ordered_slots = sorted(sess["active_slots"], key=lambda t: slot_rates[t])
        for t in ordered_slots:
            if rem_kwh <= 1e-9:
                break
            avail_site = max(0.0, site_limit_kw - slot_used[t])
            kw = min(cap, avail_site, rem_kwh / slot_hours)
            if kw > 0:
                p_matrix[i, t] = kw
                slot_used[t] += kw
                rem_kwh -= kw * slot_hours

    unmet_arr = np.array(
        [
            max(
                0.0,
                sessions[i]["energy_kwh"]
                - float(np.sum(p_matrix[i, :]) * slot_hours),
            )
            for i in range(n_sess)
        ],
        dtype=float,
    )
    return p_matrix, unmet_arr


def run_ev_optimization(
    df: pd.DataFrame,
    site_power_limit_kw: float = 10000.0,
    slot_hours: float = 1.0,
    default_max_power_kw: float = 22.0,
    default_duration_hours: float = 4.0,
    peak_rate: float = 0.28,
    off_peak_rate: float = 0.12,
    max_sessions: Optional[int] = None,
) -> Tuple[pd.DataFrame, Dict[str, Any]]:
    """
    Runs time-slot-based EV charging optimization across sessions using
    arrival_time, departure_time, max_charging_power_kw, and El_kWh demand.
    """
    print("--- Running Time-Slot EV Charging Optimization Engine ---")

    work_df = df.copy().reset_index(drop=True)
    if max_sessions is not None and max_sessions > 0:
        work_df = work_df.head(max_sessions).copy().reset_index(drop=True)

    site_limit = max(0.0, float(site_power_limit_kw))
    sessions, slots, slot_rates = _prepare_sessions_and_slots(
        df=work_df,
        default_max_power_kw=default_max_power_kw,
        default_duration_hours=default_duration_hours,
        slot_hours=slot_hours,
        peak_rate=peak_rate,
        off_peak_rate=off_peak_rate,
    )

    solved = _solve_time_slot_pulp(
        sessions=sessions,
        num_slots=len(slots),
        slot_rates=slot_rates,
        site_limit_kw=site_limit,
        slot_hours=slot_hours,
    )
    solver_used = "pulp_cbc"
    if solved is None:
        solved = _solve_time_slot_scipy_or_heuristic(
            sessions=sessions,
            num_slots=len(slots),
            slot_rates=slot_rates,
            site_limit_kw=site_limit,
            slot_hours=slot_hours,
        )
        solver_used = "scipy_highs_fallback"

    p_matrix, unmet_arr = solved

    avg_power_kw: List[float] = []
    max_allocated_kw: List[float] = []
    delivered_kwh_list: List[float] = []
    unmet_kwh_list: List[float] = []
    estimated_cost_list: List[float] = []
    schedule_slots_list: List[str] = []

    for i, sess in enumerate(sessions):
        row_p = p_matrix[i, :]
        active_vals = [float(row_p[t]) for t in sess["active_slots"] if row_p[t] > 1e-6]
        avg_kw = float(np.mean(active_vals)) if active_vals else 0.0
        max_kw = float(np.max(row_p)) if len(row_p) > 0 else 0.0
        delivered_kwh = float(np.sum(row_p) * slot_hours)
        unmet_kwh = float(unmet_arr[i])
        cost_usd = float(
            sum(row_p[t] * slot_hours * slot_rates[t] for t in range(len(slots)))
        )

        slot_alloc_dict = {
            slots[t].isoformat(): round(float(row_p[t]), 4)
            for t in sess["active_slots"]
            if row_p[t] > 1e-6
        }

        avg_power_kw.append(round(avg_kw, 4))
        max_allocated_kw.append(round(max_kw, 4))
        delivered_kwh_list.append(round(delivered_kwh, 4))
        unmet_kwh_list.append(round(unmet_kwh, 4))
        estimated_cost_list.append(round(cost_usd, 4))
        schedule_slots_list.append(str(slot_alloc_dict))

    work_df["Allocated_Power_kW"] = avg_power_kw
    work_df["Peak_Allocated_Power_kW"] = max_allocated_kw
    work_df["Delivered_Energy_kWh"] = delivered_kwh_list
    work_df["Unmet_Energy_kWh"] = unmet_kwh_list
    work_df["Estimated_Cost_USD"] = estimated_cost_list
    work_df["Time_Slot_Schedule"] = schedule_slots_list

    # Keep backward-compatible alias if any consumer checks Optimized_Power_kW
    work_df["Optimized_Power_kW"] = work_df["Allocated_Power_kW"]

    total_delivered_kwh = float(sum(delivered_kwh_list))
    total_unmet_kwh = float(sum(unmet_kwh_list))
    total_cost_usd = float(sum(estimated_cost_list))
    peak_site_power_kw = (
        float(np.max(np.sum(p_matrix, axis=0))) if p_matrix.size > 0 else 0.0
    )

    cost_metrics = {
        "solver": solver_used,
        "slot_hours": slot_hours,
        "num_time_slots": len(slots),
        "total_sessions": len(sessions),
        "total_delivered_energy_kWh": round(total_delivered_kwh, 4),
        "total_unmet_energy_kWh": round(total_unmet_kwh, 4),
        "peak_site_power_kW": round(peak_site_power_kw, 4),
        "site_power_limit_kW": site_limit,
        "estimated_cost_usd": round(total_cost_usd, 2),
        # Backward-compatible summary key
        "total_optimized_power_kW": round(float(sum(avg_power_kw)), 4),
    }

    print(f"Time-Slot Optimization completed via {solver_used}.")
    return work_df, cost_metrics
