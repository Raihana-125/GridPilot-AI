
import pandas as pd


class BaselineScheduler:
    """
    Time-slot-based baseline schedulers for EV charging.

    Supported strategies:
        1. FCFS
        2. Equal-share

    Each strategy returns a DataFrame containing a per-session
    time-slot schedule and delivered/unmet energy.
    """

    @staticmethod
    def _prepare_sessions(df_sessions):
        df = df_sessions.copy()

        if "arrival_time" not in df.columns:
            if "Start_plugin" in df.columns:
                df["arrival_time"] = df["Start_plugin"]
            else:
                raise ValueError(
                    "Session data must contain arrival_time or Start_plugin."
                )

        if "departure_time" not in df.columns:
            if "End_plugout" in df.columns:
                df["departure_time"] = df["End_plugout"]
            else:
                raise ValueError(
                    "Session data must contain departure_time or End_plugout."
                )

        if "session_ID" not in df.columns:
            raise ValueError("session_ID column is required.")

        if "El_kWh" not in df.columns:
            raise ValueError("El_kWh column is required.")

        if "max_charging_power_kw" not in df.columns:
            raise ValueError(
                "max_charging_power_kw column is required."
            )

        df["arrival_time"] = pd.to_datetime(
            df["arrival_time"], errors="raise"
        )

        df["departure_time"] = pd.to_datetime(
            df["departure_time"], errors="raise"
        )

        df["El_kWh"] = pd.to_numeric(
            df["El_kWh"], errors="raise"
        )

        df["max_charging_power_kw"] = pd.to_numeric(
            df["max_charging_power_kw"], errors="raise"
        )

        if (df["departure_time"] <= df["arrival_time"]).any():
            raise ValueError(
                "Every session must have departure_time after arrival_time."
            )

        if (df["El_kWh"] < 0).any():
            raise ValueError("Required energy cannot be negative.")

        if (df["max_charging_power_kw"] <= 0).any():
            raise ValueError(
                "Maximum charging power must be greater than zero."
            )

        return df

    @staticmethod
    def _build_time_slots(df, slot_hours):
        if slot_hours <= 0:
            raise ValueError("slot_hours must be greater than zero.")

        earliest_arrival = df["arrival_time"].min()
        latest_departure = df["departure_time"].max()

        slots = []
        current = earliest_arrival
        slot_duration = pd.Timedelta(hours=slot_hours)

        while current < latest_departure:
            slots.append(current)
            current += slot_duration

        return slots

    @staticmethod
    def _get_overlap_hours(
        session_arrival,
        session_departure,
        slot_start,
        slot_hours,
    ):
        slot_end = slot_start + pd.Timedelta(hours=slot_hours)

        overlap_start = max(session_arrival, slot_start)
        overlap_end = min(session_departure, slot_end)

        if overlap_end <= overlap_start:
            return 0.0

        return (
            overlap_end - overlap_start
        ).total_seconds() / 3600.0

    @staticmethod
    def _run_strategy(
        df_sessions,
        site_power_limit_kw,
        slot_hours,
        strategy,
    ):
        if site_power_limit_kw <= 0:
            raise ValueError(
                "site_power_limit_kw must be greater than zero."
            )

        if slot_hours <= 0:
            raise ValueError("slot_hours must be greater than zero.")

        df = BaselineScheduler._prepare_sessions(df_sessions)

        if df.empty:
            schedule_column = (
                "FCFS_Time_Slot_Schedule"
                if strategy == "fcfs"
                else "EqualShare_Time_Slot_Schedule"
            )

            df[schedule_column] = []
            df["Delivered_Energy_kWh"] = []
            df["Unmet_Energy_kWh"] = []
            df["Allocated_Power_kW"] = []

            return df

        df = df.sort_values(
            ["arrival_time", "session_ID"]
        ).reset_index(drop=True)

        slots = BaselineScheduler._build_time_slots(
            df,
            slot_hours,
        )

        remaining_energy = {
            int(row["session_ID"]): float(row["El_kWh"])
            for _, row in df.iterrows()
        }

        schedules = {
            int(row["session_ID"]): {}
            for _, row in df.iterrows()
        }

        delivered_energy = {
            int(row["session_ID"]): 0.0
            for _, row in df.iterrows()
        }

        for slot_start in slots:

            active_sessions = []

            for _, row in df.iterrows():
                session_id = int(row["session_ID"])

                overlap_hours = BaselineScheduler._get_overlap_hours(
                    row["arrival_time"],
                    row["departure_time"],
                    slot_start,
                    slot_hours,
                )

                if (
                    overlap_hours > 0
                    and remaining_energy[session_id] > 1e-9
                ):
                    active_sessions.append({
                        "session_id": session_id,
                        "arrival_time": row["arrival_time"],
                        "max_power_kw": float(
                            row["max_charging_power_kw"]
                        ),
                        "overlap_hours": overlap_hours,
                    })

            if not active_sessions:
                continue

            slot_allocations = {
                item["session_id"]: 0.0
                for item in active_sessions
            }

            available_site_power = float(site_power_limit_kw)

            if strategy == "fcfs":

                # Earlier-arriving sessions receive priority.
                active_sessions.sort(
                    key=lambda item: (
                        item["arrival_time"],
                        item["session_id"],
                    )
                )

                for item in active_sessions:
                    session_id = item["session_id"]

                    energy_limited_power = (
                        remaining_energy[session_id]
                        / item["overlap_hours"]
                    )

                    allocated_power = min(
                        item["max_power_kw"],
                        energy_limited_power,
                        available_site_power,
                    )

                    allocated_power = max(
                        0.0,
                        allocated_power,
                    )

                    slot_allocations[session_id] = allocated_power
                    available_site_power -= allocated_power

                    if available_site_power <= 1e-9:
                        break

            elif strategy == "equal_share":

                # Iterative equal-share allocation.
                # Sessions whose individual limits are reached are
                # removed, and remaining capacity is redistributed.
                pending = list(active_sessions)

                while pending and available_site_power > 1e-9:

                    equal_power = (
                        available_site_power / len(pending)
                    )

                    capped_sessions = []

                    for item in pending:
                        session_id = item["session_id"]

                        energy_limited_power = (
                            remaining_energy[session_id]
                            / item["overlap_hours"]
                        )

                        session_cap = min(
                            item["max_power_kw"],
                            energy_limited_power,
                        )

                        if session_cap <= equal_power + 1e-9:
                            capped_sessions.append(item)

                    if capped_sessions:
                        for item in capped_sessions:
                            session_id = item["session_id"]

                            energy_limited_power = (
                                remaining_energy[session_id]
                                / item["overlap_hours"]
                            )

                            session_cap = min(
                                item["max_power_kw"],
                                energy_limited_power,
                            )

                            slot_allocations[session_id] += session_cap
                            available_site_power -= session_cap
                            pending.remove(item)

                    else:
                        for item in pending:
                            session_id = item["session_id"]

                            slot_allocations[session_id] += equal_power

                        available_site_power = 0.0

            else:
                raise ValueError(
                    f"Unsupported baseline strategy: {strategy}"
                )

            # Store positive allocations and update remaining energy.
            for item in active_sessions:
                session_id = item["session_id"]
                power_kw = slot_allocations[session_id]

                if power_kw <= 1e-9:
                    continue

                energy_kwh = (
                    power_kw * item["overlap_hours"]
                )

                energy_kwh = min(
                    energy_kwh,
                    remaining_energy[session_id],
                )

                if energy_kwh <= 1e-9:
                    continue

                # Keep actual allocated power in the schedule.
                schedules[session_id][
                    slot_start.isoformat()
                ] = round(power_kw, 6)

                delivered_energy[session_id] += energy_kwh
                remaining_energy[session_id] -= energy_kwh

        schedule_column = (
            "FCFS_Time_Slot_Schedule"
            if strategy == "fcfs"
            else "EqualShare_Time_Slot_Schedule"
        )

        power_column = (
            "FCFS_Power_kW"
            if strategy == "fcfs"
            else "EqualShare_Power_kW"
        )

        df[schedule_column] = df["session_ID"].apply(
            lambda session_id: schedules[int(session_id)]
        )

        df["Delivered_Energy_kWh"] = df["session_ID"].apply(
            lambda session_id: round(
                delivered_energy[int(session_id)], 6
            )
        )

        df["Unmet_Energy_kWh"] = df["session_ID"].apply(
            lambda session_id: round(
                remaining_energy[int(session_id)], 6
            )
        )

        df[power_column] = df["session_ID"].apply(
            lambda session_id: round(
                sum(schedules[int(session_id)].values())
                / max(1, len(schedules[int(session_id)])),
                6,
            )
        )

        return df

    @staticmethod
    def run_fcfs(
        df_sessions,
        site_power_limit_kw=10000.0,
        slot_hours=1.0,
    ):
        return BaselineScheduler._run_strategy(
            df_sessions=df_sessions,
            site_power_limit_kw=site_power_limit_kw,
            slot_hours=slot_hours,
            strategy="fcfs",
        )

    @staticmethod
    def run_equal_share(
        df_sessions,
        site_power_limit_kw=10000.0,
        slot_hours=1.0,
    ):
        return BaselineScheduler._run_strategy(
            df_sessions=df_sessions,
            site_power_limit_kw=site_power_limit_kw,
            slot_hours=slot_hours,
            strategy="equal_share",
        )
