import pandas as pd


class InputValidator:

  def __init__(self):
    self.validation_errors = []

  def validate_session_data(self, df):
    self.validation_errors.clear()
    required_cols = ["session_ID", "El_kWh", "Duration_hours"]

    for col in required_cols:
      if col not in df.columns:
        self.validation_errors.append(f"Missing column: {col}")

    if self.validation_errors:
      return False

    for idx, row in df.iterrows():
      try:
        energy = float(str(row["El_kWh"]).replace(",", "."))
        duration = float(str(row["Duration_hours"]).replace(",", "."))

        if energy <= 0:
          self.validation_errors.append(
              f"Session {row['session_ID']}: Invalid energy {energy}"
          )
        if duration <= 0:
          self.validation_errors.append(
              f"Session {row['session_ID']}: Invalid duration {duration}"
          )
      except ValueError:
        self.validation_errors.append(
            f"Session {row['session_ID']}: Non-numeric value found"
        )

    return len(self.validation_errors) == 0

  def validate_site_configuration(self, site_capacity_kw):
    if site_capacity_kw <= 0:
      self.validation_errors.append("Site capacity must be greater than 0")
      return False
    return True

  def get_validation_errors(self):
    return self.validation_errors