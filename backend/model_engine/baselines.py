import pandas as pd
import numpy as np


class BaselineScheduler:
    """
    Implements First-Come-First-Served (FCFS) and Equal-Share 
    baseline scheduling strategies for EV charging comparison.
    """

    @staticmethod
    def run_fcfs(df_sessions, site_power_limit_kw=10000.0):
        """
        Allocates available power to sessions ordered by arrival time (Start_plugin).
        """
        df = df_sessions.copy()
        if "Start_plugin" in df.columns:
            df = df.sort_values("Start_plugin")
            
        allocated_powers = []
        current_load = 0.0
        
        for idx, row in df.iterrows():
            # Safely handle string/comma values for energy conversion
            raw_energy = str(row["El_kWh"]).replace(",", ".")
            required_energy = float(raw_energy) if raw_energy.replace('.', '', 1).isdigit() else 0.0
            
            # Calculate remaining available capacity at the site
            available_capacity = site_power_limit_kw - current_load
            allocated = min(required_energy, available_capacity) if available_capacity > 0 else 0.0
            
            allocated_powers.append(allocated)
            current_load += allocated
            
        df["FCFS_Power_kW"] = allocated_powers
        return df

    @staticmethod
    def run_equal_share(df_sessions, site_power_limit_kw=10000.0):
        """
        Distributes available site power equally among all active sessions.
        """
        df = df_sessions.copy()
        num_sessions = len(df)
        
        if num_sessions == 0:
            df["EqualShare_Power_kW"] = []
            return df
            
        # Distribute total site limit equally across all sessions
        share_per_session = site_power_limit_kw / num_sessions
        allocated_powers = []
        
        for idx, row in df.iterrows():
            # Safely handle string/comma values for energy conversion
            raw_energy = str(row["El_kWh"]).replace(",", ".")
            required_energy = float(raw_energy) if raw_energy.replace('.', '', 1).isdigit() else 0.0
            
            allocated = min(required_energy, share_per_session)
            allocated_powers.append(allocated)
            
        df["EqualShare_Power_kW"] = allocated_powers
        return df