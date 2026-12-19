"""Export TAPSI dataset into compact JSON files for the Node backend and React frontend."""

from __future__ import annotations

import json
from collections.abc import Iterable, Mapping, Sequence
from pathlib import Path
from typing import Any

import pandas as pd

from tapsi_ml.labeling.risk_score import make_label, risk_score, threshold

DEFAULT_IMPORTANCE: list[dict[str, Any]] = [
    {"feature": "Crime rate", "value": 0.258},
    {"feature": "Rainfall", "value": 0.235},
    {"feature": "Landslide risk", "value": 0.112},
    {"feature": "Humidity", "value": 0.029},
    {"feature": "Temperature", "value": 0.009},
]

_SEED_FIELD_MAP: dict[str, str] = {
    "state": "State",
    "zone": "Zone",
    "place_type": "Place_Type",
    "city": "City",
}


def _find_dataset_col(df: pd.DataFrame, target: str) -> str | None:
    """Return matching column name in df (case-insensitive), or None."""
    lowered = {col.lower(): col for col in df.columns}
    return lowered.get(target.lower())


def build_app_data(
    df: pd.DataFrame,
    seed: pd.DataFrame | None = None,
    source: str = "dataset",
    overrides: pd.DataFrame | None = None,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]], dict[str, Any], float | None]:
    """Build locations, monthly risk rows, metadata, and rule-agreement from a dataset."""
    work = df.copy()
    scores = risk_score(work)
    cutoff = threshold(scores, quantile=0.5)
    work["risk_score_val"] = scores

    agreement: float | None = None
    if "Safety_Label" in work.columns:
        pred_label = make_label(scores, quantile=0.5, inclusive=True)
        agreement = float((pred_label == work["Safety_Label"].astype(int)).mean())

    # Deterministic location IDs: sort distinct (Location, Latitude, Longitude) tuples
    keys = (
        work[["Location", "Latitude", "Longitude"]]
        .drop_duplicates()
        .sort_values(["Location", "Latitude", "Longitude"], kind="mergesort")
        .reset_index(drop=True)
    )
    keys["location_id"] = [f"L{i + 1:03d}" for i in range(len(keys))]

    key_lookup: dict[tuple[str, float, float], str] = {
        (str(row.Location), float(row.Latitude), float(row.Longitude)): str(row.location_id)
        for row in keys.itertuples(index=False)
    }
    work["location_id"] = [
        key_lookup[(str(loc), float(lat), float(lon))]
        for loc, lat, lon in zip(work["Location"], work["Latitude"], work["Longitude"])
    ]

    # Prepare seed lookup (unique names) and Location_ID lookup (for overrides)
    seed_unique = None
    seed_by_id = None
    if seed is not None:
        if "Location" in seed.columns:
            seed_unique = (
                seed.drop_duplicates(subset=["Location"], keep=False).set_index("Location")
            )
        if "Location_ID" in seed.columns:
            seed_by_id = seed.set_index("Location_ID")

    def _override_row(loc_name: str, lat: float, lon: float) -> pd.Series | None:
        if overrides is None or seed_by_id is None or overrides.empty:
            return None
        match = overrides[
            (overrides["Location"] == loc_name)
            & ((overrides["Latitude"] - lat).abs() < 1e-4)
            & ((overrides["Longitude"] - lon).abs() < 1e-4)
        ]
        if len(match) == 0:
            return None
        loc_id = match.iloc[0]["Location_ID"]
        if loc_id in seed_by_id.index:
            res = seed_by_id.loc[loc_id]
            return res.iloc[0] if isinstance(res, pd.DataFrame) else res
        return None

    dataset_cols = {
        out_key: _find_dataset_col(work, seed_col)
        for out_key, seed_col in _SEED_FIELD_MAP.items()
    }
    first_by_id = work.groupby("location_id", sort=False).first()

    locations: list[dict[str, Any]] = []
    for row in keys.itertuples(index=False):
        loc_id = str(row.location_id)
        loc_name = str(row.Location)
        lat = float(row.Latitude)
        lon = float(row.Longitude)

        rec: dict[str, Any] = {
            "location_id": loc_id,
            "name": loc_name,
            "latitude": lat,
            "longitude": lon,
        }

        ov = _override_row(loc_name, lat, lon)
        for out_key, seed_col in _SEED_FIELD_MAP.items():
            val: Any = None
            ds_col = dataset_cols[out_key]
            if ds_col is not None:
                val = first_by_id.loc[loc_id, ds_col]
            elif ov is not None and seed_col in ov.index:
                val = ov[seed_col]
            elif (
                seed_unique is not None
                and loc_name in seed_unique.index
                and seed_col in seed_unique.columns
            ):
                val = seed_unique.loc[loc_name, seed_col]

            if pd.notna(val) and str(val).strip() != "":
                rec[out_key] = str(val).strip()

        locations.append(rec)

    rows: list[dict[str, Any]] = [
        {
            "id": str(r.location_id),
            "y": int(r.Year),
            "m": int(r.Month),
            "s": round(float(r.risk_score_val), 4),
            "r": round(float(r.Rainfall_mm), 1),
            "t": round(float(r.Temperature_C), 1),
            "h": round(float(r.Humidity_percent), 1),
            "l": int(r.Landslide_Risk),
            "c": round(float(r.Crime_Rate), 1),
            "d": round(float(r.Tourist_Density), 2),
        }
        for r in work.itertuples(index=False)
    ]

    meta: dict[str, Any] = {
        "threshold": round(float(cutoff), 4),
        "years": sorted(int(y) for y in work["Year"].unique()),
        "sample": False,
        "source": f"Computed from {source} with the paper's label formula",
    }

    return locations, rows, meta, agreement


def _write_compact_json(path: Path, payload: Any) -> None:
    """Write compact UTF-8 JSON to disk."""
    path.write_text(
        json.dumps(payload, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )


def write_app_data(
    out_dirs: Iterable[str | Path],
    locations: Sequence[Mapping[str, Any]],
    rows: Sequence[Mapping[str, Any]],
    meta: Mapping[str, Any],
    importance: Sequence[Mapping[str, Any]] | None = None,
) -> list[Path]:
    """Write locations, risk_monthly, meta, and importance JSON files to each target directory."""
    imp_payload = list(importance) if importance is not None else list(DEFAULT_IMPORTANCE)
    written_dirs: list[Path] = []

    for directory in out_dirs:
        out_dir = Path(directory)
        out_dir.mkdir(parents=True, exist_ok=True)
        _write_compact_json(out_dir / "locations.json", list(locations))
        _write_compact_json(out_dir / "risk_monthly.json", list(rows))
        _write_compact_json(out_dir / "meta.json", dict(meta))
        _write_compact_json(out_dir / "importance.json", imp_payload)
        written_dirs.append(out_dir)

    return written_dirs