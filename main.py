import json
import pandas as pd
from demand_forecaster import DemandForecaster
from input_validator import InputValidator
from evaluation_metrics import EvaluationMetrics
from api_contract import APIContractSerializer
from optimization_engine import run_ev_optimization
from baselines import BaselineScheduler  # <--- নতুন বেসলাইন মডিউল ইমপোর্ট করা হলো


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

    # ৪. Pulp Optimization run (optimization_engine)
    site_power_limit_kw = 10000.0
    optimized_df, cost_metrics = run_ev_optimization(df, site_power_limit_kw)

    # ৪.৫ Running Baseline Schedulers (FCFS & Equal-Share) <--- নতুন বেসলাইন রান
    print("--- Running Baseline Schedulers ---")
    fcfs_df = BaselineScheduler.run_fcfs(df.head(10), site_power_limit_kw)
    equal_share_df = BaselineScheduler.run_equal_share(df.head(10), site_power_limit_kw)

    # ৫. Evaluation Metrics (EvaluationMetrics)
    metrics_evaluator = EvaluationMetrics()
    eval_results = metrics_evaluator.calculate_all_metrics(
        df_baseline=df,
        df_optimized=optimized_df,
        peak_rate=0.28,
        off_peak_rate=0.12,
    )

    # বেসলাইনের সামারি ইভালুয়েশন রেজাল্টের সাথে যুক্ত করা হলো
    eval_results["baselines_summary"] = {
        "fcfs_total_power_kW": float(fcfs_df["FCFS_Power_kW"].sum()) if "FCFS_Power_kW" in fcfs_df.columns else 0.0,
        "equal_share_total_power_kW": float(equal_share_df["EqualShare_Power_kW"].sum()) if "EqualShare_Power_kW" in equal_share_df.columns else 0.0
    }

    # ৬. API Contract Formatting (APIContractSerializer)
    final_api_output = APIContractSerializer.format_pipeline_output(
        schedule_df=optimized_df,
        cost_metrics=cost_metrics,
        forecast_data=forecast_results,
        evaluation_metrics=eval_results,
    )

    # ৭. JSON Contract File Saving
    with open("api_response_contract.json", "w", encoding="utf-8") as f:
        json.dump(final_api_output, f, indent=4, ensure_ascii=False)
    print("JSON contract file generated successfully!")

    # ৮. CSV Schedule Export
    output_filename = "optimized_charging_schedule.csv"
    optimized_df.to_csv(output_filename, index=False)
    print(f" Optimized schedule successfully saved to {output_filename}")

    print("\n--- Pipeline Execution Completed Successfully ---")
    
    output_str = json.dumps(final_api_output, indent=4)
    print(output_str[:400] + "\n... [Output Truncated for Display]")


if __name__ == "__main__":
    main()