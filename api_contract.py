import json


class APIContractSerializer:

  @staticmethod
  def format_pipeline_output(
      schedule_df, cost_metrics, forecast_data, evaluation_metrics
  ):

    schedule_list = schedule_df.to_dict(orient="records")

    payload = {
        "status": "success",
        "code": 200,
        "data": {
            "schedule": schedule_list,
            "financial_summary": cost_metrics,
            "demand_forecast": forecast_data,
            "performance_metrics": evaluation_metrics,
        },
    }

    return json.dumps(payload, indent=4, ensure_ascii=False)