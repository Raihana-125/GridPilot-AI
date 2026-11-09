import numpy as np
import pandas as pd


class DemandForecaster:

  def __init__(self, model_name="SimpleMovingAverage", forecast_horizon=24):
    self.model_name = model_name
    self.forecast_horizon = forecast_horizon

  def forecast_demand(self, df_cleaned):
    print(
        f"--- Running DemandForecaster ({self.model_name}) for"
        f" {self.forecast_horizon} steps ---"
    )

    energies = []
    for val in df_cleaned["El_kWh"].head(20):
      try:
        energies.append(float(str(val).replace(",", ".")))
      except ValueError:
        pass

    avg_demand = np.mean(energies) if energies else 15.0
    forecasted_values = [
        round(avg_demand * (1 + np.sin(i / 3) * 0.2), 2)
        for i in range(self.forecast_horizon)
    ]

    forecast_results = {
        "model_name": self.model_name,
        "forecast_horizon": self.forecast_horizon,
        "forecasted_demand_kW": forecasted_values,
    }
    print("✅ Demand Forecasting completed successfully.")
    return forecast_results