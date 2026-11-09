import pandas as pd
from demand_forecaster import DemandForecaster
from input_validator import InputValidator
from optimization_engine import run_ev_optimization


def main():
  print("=== GridPilot AI: EV Charging Optimization Pipeline ===")

  # ১. loading the dataset (CSV file)
  csv_file = "Dataset 1_EV charging reports.csv"
 
  # ২. Check data validation (InputValidator)
  validator = InputValidator()
  if not validator.validate_session_data(df):
    print("❌ Validation Errors Found:")
    for err in validator.get_validation_errors():
      print(f"  - {err}")
    return
  print("✅ Data Validation Passed!")

  # ৩. Demand Forecasting (DemandForecaster)
  forecaster = DemandForecaster(
      model_name="SimpleMovingAverage", forecast_horizon=24
  )
  forecast_results = forecaster.forecast_demand(df)

  # ৪. Pulp Optimization run(optimization_engine)
  site_power_limit_kw = 50.0  # সাইটের সর্বোচ্চ পাওয়ার লিমিট
  optimized_df, cost_metrics = run_ev_optimization(df, site_power_limit_kw)

  

  

  print("\n--- Pipeline Execution Completed Successfully ---")
  print(final_api_output[:400] + "\n... [Output Truncated for Display]")


if __name__ == "__main__":
  main()