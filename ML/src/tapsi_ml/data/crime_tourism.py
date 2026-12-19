"""Load state-level crime rate and tourist density panel (2020-2022)."""

from __future__ import annotations

from pathlib import Path

import pandas as pd


def load_state_panel(panel_path: str | Path) -> pd.DataFrame:
    """Read state_panel_2020_2022.csv and return (State, Year, Crime_Rate, Tourist_Density)."""
    df = pd.read_csv(panel_path)

    state_col = "state" if "state" in df.columns else "State"
    year_col = "year" if "year" in df.columns else "Year"

    required = {state_col, year_col, "crime_rate_per_100k", "tourist_density_per_km2"}
    missing = required - set(df.columns)
    if missing:
        raise ValueError(f"State panel is missing required columns: {sorted(missing)}")

    out = df[[state_col, year_col, "crime_rate_per_100k", "tourist_density_per_km2"]].copy()
    out = out.rename(
        columns={
            state_col: "State",
            year_col: "Year",
            "crime_rate_per_100k": "Crime_Rate",
            "tourist_density_per_km2": "Tourist_Density",
        }
    )
    out["State"] = out["State"].astype(str).str.strip()
    out["Year"] = out["Year"].astype(int)
    out["Crime_Rate"] = pd.to_numeric(out["Crime_Rate"], errors="coerce")
    out["Tourist_Density"] = pd.to_numeric(out["Tourist_Density"], errors="coerce")
    return out.drop_duplicates(subset=["State", "Year"]).reset_index(drop=True)