import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error, root_mean_squared_error


class DemandForecaster:
    """
    Forecasts near-term EV charging demand using:
    1. Historical Hourly Average (Baseline)
    2. Random Forest Regressor (ML model, when sufficient data is available)
    Evaluates both using MAE and RMSE per Proposal FR-07 & Section 6.
    """

    def __init__(self, model_name="RandomForest", forecast_horizon=24, min_samples_for_ml=48):
        self.model_name = model_name
        self.forecast_horizon = forecast_horizon
        self.min_samples_for_ml = min_samples_for_ml
        self.rf_model = RandomForestRegressor(
            n_estimators=100,
            max_depth=8,
            random_state=42
        )

    def _prepare_hourly_series(self, df_cleaned: pd.DataFrame) -> pd.DataFrame:
        """Converts raw EV session logs into a continuous hourly demand (kW) time-series."""
        df = df_cleaned.copy()

        # Clean energy column
        df["El_kWh"] = (
            df["El_kWh"]
            .astype(str)
            .str.replace(",", ".", regex=False)
            .apply(pd.to_numeric, errors="coerce")
            .fillna(0.0)
        )

        # Detect timestamp column
        time_col = None
        for candidate in ["Start_plugin", "start_time", "arrival_time", "timestamp"]:
            if candidate in df.columns:
                time_col = candidate
                break

        if time_col is not None:
            df["timestamp"] = pd.to_datetime(
    df[time_col], dayfirst=True, errors="coerce"
)
            df = df.dropna(subset=["timestamp"]).sort_values("timestamp")

        # Fallback if no valid timestamps exist in dataset
        if time_col is None or df.empty:
            total_steps = max(72, self.forecast_horizon * 3)
            synthetic_index = pd.date_range(start="2026-01-01 00:00:00", periods=total_steps, freq="h")
            base_vals = df["El_kWh"].values if len(df) > 0 else np.array([15.0])
            repeated = np.resize(base_vals, total_steps)
            ts_df = pd.DataFrame({"demand_kW": repeated}, index=synthetic_index)
            return ts_df

        # Floor timestamps to hourly intervals and sum energy (kWh per hour == average kW)
        df["interval"] = df["timestamp"].dt.floor("h")
        hourly = df.groupby("interval")["El_kWh"].sum()

        # Reindex to fill missing hours with 0.0 kW
        full_idx = pd.date_range(start=hourly.index.min(), end=hourly.index.max(), freq="h")
        ts_df = pd.DataFrame({"demand_kW": hourly.reindex(full_idx, fill_value=0.0)})
        return ts_df

    def _create_features(self, ts_df: pd.DataFrame) -> pd.DataFrame:
        """Generates time-based and lag features for ML forecasting."""
        feat = ts_df.copy()
        feat["hour"] = feat.index.hour
        feat["day_of_week"] = feat.index.dayofweek
        feat["is_weekend"] = (feat["day_of_week"] >= 5).astype(int)
        feat["lag_1"] = feat["demand_kW"].shift(1)
        feat["lag_2"] = feat["demand_kW"].shift(2)
        feat["rolling_mean_3"] = feat["demand_kW"].shift(1).rolling(window=3, min_periods=1).mean()
        return feat.dropna()

    def _historical_baseline_predict(self, train_df: pd.DataFrame, target_index: pd.DatetimeIndex) -> list:
        """Predicts demand using historical average for each hour of the day."""
        hourly_profile = train_df.groupby(train_df.index.hour)["demand_kW"].mean().to_dict()
        overall_mean = float(train_df["demand_kW"].mean()) if not train_df.empty else 0.0
        return [round(float(hourly_profile.get(ts.hour, overall_mean)), 2) for ts in target_index]

    def forecast_demand(self, df_cleaned: pd.DataFrame) -> dict:
        print(f"--- Running DemandForecaster ({self.model_name}) for {self.forecast_horizon} steps ---")

        ts_df = self._prepare_hourly_series(df_cleaned)
        feat_df = self._create_features(ts_df)

        feature_cols = ["hour", "day_of_week", "is_weekend", "lag_1", "lag_2", "rolling_mean_3"]
        last_timestamp = ts_df.index[-1]
        future_index = pd.date_range(
            start=last_timestamp + pd.Timedelta(hours=1),
            periods=self.forecast_horizon,
            freq="h"
        )

        # Evaluate and train if sufficient historical intervals exist
        if len(feat_df) >= self.min_samples_for_ml and self.model_name == "RandomForest":
            split_idx = int(len(feat_df) * 0.8)
            train_data = feat_df.iloc[:split_idx]
            test_data = feat_df.iloc[split_idx:]

            X_train, y_train = train_data[feature_cols], train_data["demand_kW"]
            X_test, y_test = test_data[feature_cols], test_data["demand_kW"]

            # 1. Baseline Evaluation on Test Set
            baseline_test_preds = self._historical_baseline_predict(train_data, test_data.index)
            baseline_mae = round(float(mean_absolute_error(y_test, baseline_test_preds)), 3)
            baseline_rmse = round(float(root_mean_squared_error(y_test, baseline_test_preds)), 3)

            # 2. Random Forest Training & Evaluation on Test Set
            self.rf_model.fit(X_train, y_train)
            rf_test_preds = np.clip(self.rf_model.predict(X_test), 0, None)
            rf_mae = round(float(mean_absolute_error(y_test, rf_test_preds)), 3)
            rf_rmse = round(float(root_mean_squared_error(y_test, rf_test_preds)), 3)

            # Retrain on full available data for future forecast
            self.rf_model.fit(feat_df[feature_cols], feat_df["demand_kW"])

            # Recursive multi-step forecast for future horizon
            history_vals = list(ts_df["demand_kW"].tail(3).values)
            rf_future_preds = []

            for ts in future_index:
                lag_1 = history_vals[-1]
                lag_2 = history_vals[-2] if len(history_vals) >= 2 else lag_1
                rolling_3 = float(np.mean(history_vals[-3:]))

                X_step = pd.DataFrame([{
                    "hour": ts.hour,
                    "day_of_week": ts.dayofweek,
                    "is_weekend": int(ts.dayofweek >= 5),
                    "lag_1": lag_1,
                    "lag_2": lag_2,
                    "rolling_mean_3": rolling_3
                }])

                pred = max(0.0, float(self.rf_model.predict(X_step)[0]))
                pred_rounded = round(pred, 2)
                rf_future_preds.append(pred_rounded)
                history_vals.append(pred_rounded)

            baseline_future_preds = self._historical_baseline_predict(ts_df, future_index)
            active_model = "RandomForest"
            primary_forecast = rf_future_preds
            metrics = {
                "random_forest": {"mae": rf_mae, "rmse": rf_rmse},
                "historical_baseline": {"mae": baseline_mae, "rmse": baseline_rmse}
            }
            fallback_reason = None

        else:
            # Fallback to Historical Hourly Baseline when data is insufficient
            baseline_future_preds = self._historical_baseline_predict(ts_df, future_index)
            
            # In-sample error check for transparency
            in_sample_preds = self._historical_baseline_predict(ts_df, ts_df.index)
            baseline_mae = round(float(mean_absolute_error(ts_df["demand_kW"], in_sample_preds)), 3)
            baseline_rmse = round(float(root_mean_squared_error(ts_df["demand_kW"], in_sample_preds)), 3)

            active_model = "HistoricalHourlyBaseline"
            primary_forecast = baseline_future_preds
            metrics = {
                "historical_baseline": {"mae": baseline_mae, "rmse": baseline_rmse}
            }
            fallback_reason = (
                f"Insufficient historical intervals ({len(feat_df)} < {self.min_samples_for_ml}); "
                "used HistoricalHourlyBaseline per FR-07."
            )

        forecast_results = {
            "model_name": active_model,
            "forecast_horizon": self.forecast_horizon,
            "timestamps": [ts.strftime("%Y-%m-%d %H:%M") for ts in future_index],
            "forecasted_demand_kW": primary_forecast,
            "baseline_forecast_kW": baseline_future_preds,
            "evaluation_metrics": metrics,
            "notes": fallback_reason
        }

        print(f"Demand Forecasting completed ({active_model}). Metrics: {metrics}")
        return forecast_results