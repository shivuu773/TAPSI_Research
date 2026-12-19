"""Compute ordinal Landslide_Risk (0, 1, 2) per place from NASA GLC or optional GSI raster."""

from __future__ import annotations

from pathlib import Path
from urllib.request import urlretrieve

import numpy as np
import pandas as pd

GLC_URL = (
    "https://data.nasa.gov/docs/legacy/Global_Landslide_Catalog_Export/"
    "Global_Landslide_Catalog_Export_rows.csv"
)
EARTH_RADIUS_KM = 6371.0088


def _haversine_km(lat1: float, lon1: float, lat2: np.ndarray, lon2: np.ndarray) -> np.ndarray:
    """Vectorised haversine distance in kilometres."""
    r_lat1 = np.radians(lat1)
    r_lon1 = np.radians(lon1)
    r_lat2 = np.radians(lat2)
    r_lon2 = np.radians(lon2)
    dlat = r_lat2 - r_lat1
    dlon = r_lon2 - r_lon1
    a = np.sin(dlat / 2.0) ** 2 + np.cos(r_lat1) * np.cos(r_lat2) * np.sin(dlon / 2.0) ** 2
    return 2.0 * EARTH_RADIUS_KM * np.arcsin(np.sqrt(np.clip(a, 0.0, 1.0)))


def _load_glc_india(glc_path: Path) -> pd.DataFrame:
    """Load NASA Global Landslide Catalog (downloading if missing) and filter to India."""
    if not glc_path.exists():
        glc_path.parent.mkdir(parents=True, exist_ok=True)
        urlretrieve(GLC_URL, glc_path)

    glc = pd.read_csv(glc_path, low_memory=False)
    glc["latitude"] = pd.to_numeric(glc.get("latitude"), errors="coerce")
    glc["longitude"] = pd.to_numeric(glc.get("longitude"), errors="coerce")
    glc = glc.dropna(subset=["latitude", "longitude"])

    in_bbox = (
        (glc["latitude"] >= 6.0)
        & (glc["latitude"] <= 37.5)
        & (glc["longitude"] >= 68.0)
        & (glc["longitude"] <= 98.0)
    )
    if "country_name" in glc.columns:
        is_india = glc["country_name"].astype(str).str.strip().str.lower() == "india"
        glc = glc[is_india | in_bbox]
    else:
        glc = glc[in_bbox]

    return glc[["latitude", "longitude"]].reset_index(drop=True)


def _sample_gsi_raster(places_df: pd.DataFrame, raster_path: Path) -> pd.Series | None:
    """Sample optional GSI NLSM susceptibility raster (classes 1-2 -> 0, 3 -> 1, 4-5 -> 2)."""
    if not raster_path.exists():
        return None
    try:
        import rasterio  # type: ignore[import-not-found]
    except ImportError:
        return None

    coords = list(zip(places_df["Longitude"].astype(float), places_df["Latitude"].astype(float)))
    values: list[int | None] = []
    with rasterio.open(raster_path) as src:
        for sample in src.sample(coords):
            v = int(sample[0]) if len(sample) > 0 and np.isfinite(sample[0]) else -1
            if v in (1, 2):
                values.append(0)
            elif v == 3:
                values.append(1)
            elif v in (4, 5):
                values.append(2)
            else:
                values.append(None)
    return pd.Series(values, index=places_df.index, dtype="object")


def compute_landslide_risk(
    places_df: pd.DataFrame,
    glc_path: str | Path,
    gsi_raster_path: str | Path | None = None,
    radius_km: float = 25.0,
) -> pd.DataFrame:
    """Assign Landslide_Risk (0, 1, 2) and Risk_Source for every place."""
    valid = places_df.dropna(subset=["Latitude", "Longitude"]).copy()
    glc_india = _load_glc_india(Path(glc_path))
    glc_lats = glc_india["latitude"].to_numpy(dtype=float)
    glc_lons = glc_india["longitude"].to_numpy(dtype=float)

    gsi_vals = (
        _sample_gsi_raster(valid, Path(gsi_raster_path))
        if gsi_raster_path is not None
        else None
    )

    risks: list[int] = []
    sources: list[str] = []

    for idx, row in valid.iterrows():
        if gsi_vals is not None and gsi_vals.loc[idx] is not None:
            risks.append(int(gsi_vals.loc[idx]))
            sources.append("GSI_NLSM")
            continue

        dists = _haversine_km(float(row["Latitude"]), float(row["Longitude"]), glc_lats, glc_lons)
        count = int((dists <= radius_km).sum())
        if count == 0:
            risk = 0
        elif count <= 4:
            risk = 1
        else:
            risk = 2
        risks.append(risk)
        sources.append("NASA_GLC")

    return pd.DataFrame(
        {
            "Location_ID": valid["Location_ID"].astype(str).to_numpy(),
            "Landslide_Risk": risks,
            "Risk_Source": sources,
        }
    )