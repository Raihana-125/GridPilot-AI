import csv
import io
import json
from datetime import datetime, timezone
from typing import Any

import numpy as np
import pandas as pd


class APIContractSerializer:

  @staticmethod
  def _sanitize_value(value: Any) -> Any:
    if value is None:
      return None
    if isinstance(value, (pd.Timestamp, datetime)):
      return value.isoformat()
    if isinstance(value, (np.integer,)):
      return int(value)
    if isinstance(value, (np.floating, float)):
      if np.isnan(value) or np.isinf(value):
        return None
      return round(float(value), 4)
    if isinstance(value, (np.bool_, bool)):
      return bool(value)
    if isinstance(value, np.ndarray):
      return [APIContractSerializer._sanitize_value(v) for v in value.tolist()]
    if isinstance(value, dict):
      return {
          str(k): APIContractSerializer._sanitize_value(v)
          for k, v in value.items()
      }
    if isinstance(value, (list, tuple)):
      return [APIContractSerializer._sanitize_value(v) for v in value]
    if pd.isna(value):
      return None
    return value

  @staticmethod
  def _dataframe_to_records(df: pd.DataFrame | None) -> list[dict[str, Any]]:
    if df is None or not isinstance(df, pd.DataFrame) or df.empty:
      return []
    records = df.to_dict(orient="records")
    return [APIContractSerializer._sanitize_value(row) for row in records]

  @classmethod
  def build_payload(
      cls,
      schedule_df: pd.DataFrame | None,
      cost_metrics: dict[str, Any] | None,
      forecast_data: Any,
      evaluation_metrics: dict[str, Any] | None,
      metadata: dict[str, Any] | None = None,
      status: str = "success",
      code: int = 200,
      warnings: list[str] | None = None,
  ) -> dict[str, Any]:
    meta = {
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
        "contract_version": "1.0",
    }
    if metadata:
      meta.update(cls._sanitize_value(metadata))

    payload: dict[str, Any] = {
        "status": status,
        "code": code,
        "metadata": meta,
        "data": {
            "schedule": cls._dataframe_to_records(schedule_df),
            "financial_summary": cls._sanitize_value(cost_metrics or {}),
            "demand_forecast": cls._sanitize_value(forecast_data),
            "performance_metrics": cls._sanitize_value(evaluation_metrics or {}),
        },
    }

    if warnings:
      payload["warnings"] = cls._sanitize_value(warnings)

    return payload

  @classmethod
  def format_pipeline_output(
      cls,
      schedule_df: pd.DataFrame | None,
      cost_metrics: dict[str, Any] | None,
      forecast_data: Any,
      evaluation_metrics: dict[str, Any] | None,
      metadata: dict[str, Any] | None = None,
      status: str = "success",
      code: int = 200,
      warnings: list[str] | None = None,
  ) -> dict[str, Any]:
    """Return a sanitized Python dict directly so FastAPI serializes it once."""
    return cls.build_payload(
        schedule_df=schedule_df,
        cost_metrics=cost_metrics,
        forecast_data=forecast_data,
        evaluation_metrics=evaluation_metrics,
        metadata=metadata,
        status=status,
        code=code,
        warnings=warnings,
    )

  @classmethod
  def to_json_string(
      cls,
      schedule_df: pd.DataFrame | None,
      cost_metrics: dict[str, Any] | None,
      forecast_data: Any,
      evaluation_metrics: dict[str, Any] | None,
      metadata: dict[str, Any] | None = None,
      status: str = "success",
      code: int = 200,
      warnings: list[str] | None = None,
      indent: int = 4,
  ) -> str:
    """Explicit helper when a raw JSON string is needed (e.g., file export)."""
    payload = cls.build_payload(
        schedule_df=schedule_df,
        cost_metrics=cost_metrics,
        forecast_data=forecast_data,
        evaluation_metrics=evaluation_metrics,
        metadata=metadata,
        status=status,
        code=code,
        warnings=warnings,
    )
    return json.dumps(payload, indent=indent, ensure_ascii=False)

  @classmethod
  def export_schedule_csv(cls, schedule_df: pd.DataFrame | None) -> str:
    records = cls._dataframe_to_records(schedule_df)
    if not records:
      return ""

    fieldnames: list[str] = []
    for row in records:
      for key in row.keys():
        if key not in fieldnames:
          fieldnames.append(key)

    output = io.StringIO()
    writer = csv.DictWriter(output, fieldnames=fieldnames, extrasaction="ignore")
    writer.writeheader()
    for row in records:
      writer.writerow({k: ("" if v is None else v) for k, v in row.items()})
    return output.getvalue()

  @classmethod
  def export_summary_csv(
      cls,
      evaluation_metrics: dict[str, Any] | None,
      cost_metrics: dict[str, Any] | None = None,
  ) -> str:
    flat_rows: list[dict[str, Any]] = []

    def _flatten(section: str, obj: Any, prefix: str = "") -> None:
      if isinstance(obj, dict):
        for k, v in obj.items():
          new_key = f"{prefix}.{k}" if prefix else str(k)
          _flatten(section, v, new_key)
      else:
        clean_val = cls._sanitize_value(obj)
        flat_rows.append({
            "section": section,
            "metric": prefix,
            "value": "" if clean_val is None else clean_val,
        })

    _flatten("performance_metrics", evaluation_metrics or {})
    if cost_metrics:
      _flatten("financial_summary", cost_metrics)

    if not flat_rows:
      return ""

    output = io.StringIO()
    writer = csv.DictWriter(
        output, fieldnames=["section", "metric", "value"]
    )
    writer.writeheader()
    writer.writerows(flat_rows)
    return output.getvalue()