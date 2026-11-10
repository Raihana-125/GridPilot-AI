import pandas as pd
from demand_forecaster import DemandForecaster
from input_validator import InputValidator
from optimization_engine import run_ev_optimization


def main():
  print("=== GridPilot AI: EV Charging Optimization Pipeline ===")

  # ১. loading the dataset (CSV file)
  csv_file = r"Dataset 1_EV charging reports.csv"
  try:
    df = pd.read_csv(r"C:\Users\USER\Downloads\cleaned_ev_sessions.csv")
    print(f" Loaded dataset successfully: {len(df)} rows found.")
    print("Columns in your dataset:", df.columns.tolist())  
  except FileNotFoundError:
    print(f" Error: Could not find {csv_file}")
    return
  # ২. Check data validation (InputValidator)
  validator = InputValidator()
  if not validator.validate_session_data(df):
    print(" Validation Errors Found:")
    for err in validator.get_validation_errors():
      print(f"  - {err}")
    return
  print(" Data Validation Passed!")

  # ৩. Demand Forecasting (DemandForecaster)
  forecaster = DemandForecaster(
      model_name="SimpleMovingAverage", forecast_horizon=24
  )
  forecast_results = forecaster.forecast_demand(df)

  # ৪. Pulp Optimization run(optimization_engine)
  site_power_limit_kw = 10000.0  
  optimized_df, cost_metrics = run_ev_optimization(df, site_power_limit_kw)

  output_filename = "optimized_charging_schedule.csv"
  optimized_df.to_csv(output_filename, index=False)
  print(f" Optimized schedule successfully saved to {output_filename}")

  

  print("\n--- Pipeline Execution Completed Successfully ---")
  

if __name__ == "__main__":
  main()