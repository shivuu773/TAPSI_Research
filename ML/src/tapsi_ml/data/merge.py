"""Join weather, landslide, and state panel tables, drop missing rows, and label TAPSI dataset."""

from __future__ import annotations

from datetime import datetime
from pathlib import Path

import pandas as pd

from tapsi_ml.labeling.risk_score import make_label, risk_score

DATASET_COLUMNS: list[str] = [
    "Location",
    "Latitude",
    "Longitude",
    "Year",
    "Month",
    "Rainfall_mm",
    "Temperature_C",
    "Humidity_percent",
    "Landslide_Risk",
    "Crime_Rate",
    "Tourist_Density",
    "Safety_Label",
]

EXTENDED_EXTRA_COLUMNS: list[str] = [
    "state",
    "Zone",
    "Place_Type",
    "City",
    "geocode_level",
    "Risk_Source",
    "Risk_Score",
]


def merge_and_label(
    places_df: pd.DataFrame,
    climate_df: pd.DataFrame,
    landslide_df: pd.DataFrame,
    state_panel_df: pd.DataFrame,
) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Join all data tables, drop rows with any missing value (never impute), and compute labels."""
    merged = (
        climate_df.merge(places_df, on="Location_ID", how="left")
        .merge(landslide_df, on="Location_ID", how="left")
        .merge(state_panel_df, on=["State", "Year"], how="left")
    )

    before = len(merged)
    check_cols = [c for c in DATASET_COLUMNS if c != "Safety_Label"]
    na_counts = merged[check_cols].isna().sum()
    na_reasons = {col: int(cnt) for col, cnt in na_counts.items() if cnt > 0}

    cleaned = merged.dropna(subset=check_cols).copy()
    dropped = before - len(cleaned)
    print(f"Merge complete: {before} rows -> {len(cleaned)} kept ({dropped} dropped due to missing values).")
    if na_reasons:
        print(f"Missing-value counts before drop (never imputed): {na_reasons}")

    cleaned["Year"] = cleaned["Year"].astype(int)
    cleaned["Month"] = cleaned["Month"].astype(int)
    cleaned["Landslide_Risk"] = cleaned["Landslide_Risk"].astype(int)

    scores = risk_score(cleaned)
    cleaned["Risk_Score"] = scores
    cleaned["Safety_Label"] = make_label(scores, quantile=0.5, inclusive=True).astype(int)

    cleaned = cleaned.sort_values(["Location", "Latitude", "Longitude", "Year", "Month"]).reset_index(
        drop=True
    )

    final_df = cleaned[DATASET_COLUMNS].copy()
    extended_df = cleaned.rename(columns={"State": "state"})[
        DATASET_COLUMNS + [c for c in EXTENDED_EXTRA_COLUMNS if c in cleaned.rename(columns={"State": "state"}).columns]
    ].copy()

    return final_df, extended_df


def write_processed_datasets(
    final_df: pd.DataFrame,
    extended_df: pd.DataFrame,
    target_path: str | Path,
    force: bool = False,
) -> tuple[Path, Path]:
    """Write TAPSI_final_dataset.csv and TAPSI_final_extended.csv.

    Never overwrites an existing target_path unless force=True; otherwise writes a timestamped file
    next to it.
    """
    target = Path(target_path)
    target.parent.mkdir(parents=True, exist_ok=True)

    if target.exists() and not force:
        stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        out_main = target.with_name(f"{target.stem}_{stamp}{target.suffix}")
        out_ext = target.with_name(f"TAPSI_final_extended_{stamp}.csv")
    else:
        out_main = target
        out_ext = target.with_name("TAPSI_final_extended.csv")

    final_df.to_csv(out_main, index=False)
    extended_df.to_csv(out_ext, index=False)
    print(f"Wrote dataset:  {out_main} ({final_df.shape[0]} x {final_df.shape[1]})")
    print(f"Wrote extended: {out_ext} ({extended_df.shape[0]} x {extended_df.shape[1]})")
    return out_main, out_ext