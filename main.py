import json
from pathlib import Path
import pandas as pd

from demand_forecaster import DemandForecaster
from input_validator import InputValidator
from evaluation_metrics import EvaluationMetrics
from api_contract import APIContractSerializer
from optimization_engine import run_ev_optimization
from baselines import BaselineScheduler


def load_ev_dataset(csv_path: Path) -> pd.DataFrame:
    """Load CSV handling both semicolon (;) and comma (,) delimiters."""
    with open(csv_path, "r", encoding="utf-8-sig") as f:
        first_line = f.readline()
    sep = ";" if ";" in first_line else ","
    df = pd.read_csv(csv_path, sep=sep)
    df.columns = [col.strip() for col in df.columns]
    return df


def main():
    print("=== GridPilot AI: EV Charging Optimization Pipeline ===")

    # ১. Loading the dataset (CSV file)
    default_csv = Path(r"C:\Users\USER\Downloads\cleaned_ev_sessions.csv")
    fallback_csv = Path("Dataset 1_EV charging reports.csv")
    csv_path = default_csv if default_csv.exists() else fallback_csv

    if not csv_path.exists():
        print(f"Error: Could not find dataset at {default_csv} or {fallback_csv}")
        return

    df = load_ev_dataset(csv_path)
    print(f"Loaded dataset successfully ({csv_path.name}): {len(df)} rows found.")
    print("Columns in dataset:", df.columns.tolist())

    # ২. Data validation (InputValidator)
    validator = InputValidator()
    if not validator.validate_session_data(df):
        print("Validation Errors Found:")
        for err in validator.get_validation_errors():
            print(f"  - {err}")
        return
    print("Data Validation Passed!")

    # ৩. Demand Forecasting (DemandForecaster)
    forecaster = DemandForecaster(
        model_name="SimpleMovingAverage", forecast_horizon=24
    )
    forecast_results = forecaster.forecast_demand(df)

    # ৪. PuLP Optimization run (optimization_engine)
    site_power_limit_kw = 10000.0
    optimized_df, cost_metrics = run_ev_optimization(df, site_power_limit_kw)

    # ৪.৫ Running Baseline Schedulers (FCFS & Equal-Share)
    print("--- Running Baseline Schedulers ---")
    fcfs_df = BaselineScheduler.run_fcfs(df, site_power_limit_kw)
    equal_share_df = BaselineScheduler.run_equal_share(df, site_power_limit_kw)

    # ৫. Evaluation Metrics (EvaluationMetrics)
    metrics_evaluator = EvaluationMetrics()
    eval_results = metrics_evaluator.calculate_all_metrics(
        df_baseline=df,
        df_optimized=optimized_df,
        df_fcfs=fcfs_df,
        df_equal_share=equal_share_df,
        peak_rate=0.28,
        off_peak_rate=0.12,
    )

    # ৬. API Contract Formatting (APIContractSerializer)
    payload_dict = APIContractSerializer.build_payload(
        schedule_df=optimized_df,
        cost_metrics=cost_metrics,
        forecast_data=forecast_results,
        evaluation_metrics=eval_results,
        metadata={
            "source_file": str(csv_path),
            "site_power_limit_kw": site_power_limit_kw,
            "row_count": len(df),
        },
    )

    # ৭. JSON Contract File Saving (clean JSON object, not double-encoded string)
    json_filename = "api_response_contract.json"
    with open(json_filename, "w", encoding="utf-8") as f:
        json.dump(payload_dict, f, indent=4, ensure_ascii=False)
    print(f"JSON contract file generated successfully: {json_filename}")

    # ৮. CSV Schedule Export
    output_filename = "optimized_charging_schedule.csv"
    optimized_df.to_csv(output_filename, index=False)
    print(f"Optimized schedule successfully saved to {output_filename}")

    print("\n--- Pipeline Execution Completed Successfully ---")
    output_str = json.dumps(payload_dict, indent=4, ensure_ascii=False)
    print(output_str[:400] + "\n... [Output Truncated for Display]")


if __name__ == "__main__":
    main()