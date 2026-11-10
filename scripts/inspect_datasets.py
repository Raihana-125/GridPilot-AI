import pandas as pd

files = {
    "Cleaned EV Sessions":
        "data/processed/cleaned_ev_sessions.csv",

    "Optimized EV Schedule":
        "data/outputs/optimized_ev_schedule_full.csv"
}

for name, path in files.items():

    print("\n" + "=" * 60)
    print(name)
    print("=" * 60)

    df = pd.read_csv(path)

    print("\nFirst 5 rows:")
    print(df.head())

    print("\nShape:")
    print(df.shape)

    print("\nColumns:")
    print(df.columns.tolist())

    print("\nData types:")
    print(df.dtypes)

    print("\nMissing values:")
    print(df.isnull().sum())

    print("\nDuplicate rows:")
    print(df.duplicated().sum())

    print("\nSummary:")
    print(df.describe(include="all"))
    