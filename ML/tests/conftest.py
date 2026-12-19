"""Pytest configuration and synthetic fixtures (test data, not real)."""

from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
import pandas as pd
import pytest

ROOT: Path = Path(__file__).resolve().parents[1]
SRC_DIR: str = str(ROOT / "src")

if SRC_DIR not in sys.path:
    sys.path.insert(0, SRC_DIR)


@pytest.fixture
def toy_df() -> pd.DataFrame:
    """Return a small synthetic DataFrame (test data, not real) for unit tests."""
    rng = np.random.default_rng(0)
    rows: list[dict[str, object]] = []
    for i in range(12):
        lat = float(rng.uniform(8.0, 34.0))
        lon = float(rng.uniform(70.0, 95.0))
        for year in (2020, 2021, 2022):
            crime = float(rng.gamma(3.0, 80.0))
            density = float(rng.gamma(2.0, 30.0))
            for month in range(1, 13):
                rows.append(
                    {
                        "Location": f"Place {i}",
                        "Latitude": lat,
                        "Longitude": lon,
                        "Year": year,
                        "Month": month,
                        "Rainfall_mm": float(rng.gamma(2.0, 40.0)),
                        "Temperature_C": float(rng.normal(25.0, 6.0)),
                        "Humidity_percent": float(rng.uniform(30.0, 90.0)),
                        "Landslide_Risk": int(rng.integers(0, 3)),
                        "Crime_Rate": crime,
                        "Tourist_Density": density,
                    }
                )
    return pd.DataFrame(rows)