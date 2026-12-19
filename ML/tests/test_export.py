"""Unit tests for tapsi_ml.export.app_data."""

from __future__ import annotations

import json
from pathlib import Path

import pandas as pd

from tapsi_ml.export.app_data import build_app_data, write_app_data
from tapsi_ml.labeling.risk_score import make_label, risk_score


def test_build_app_data_shapes_keys_and_stability(toy_df: pd.DataFrame) -> None:
    """Output shapes, required keys, L001 IDs, stability, and exact rule agreement."""
    labeled = toy_df.copy()
    labeled["Safety_Label"] = make_label(risk_score(labeled))

    locations_a, rows_a, meta_a, agreement_a = build_app_data(labeled, source="toy.csv")
    locations_b, rows_b, _, _ = build_app_data(
        labeled.sample(frac=1.0, random_state=7).reset_index(drop=True),
        source="toy.csv",
    )

    assert agreement_a == 1.0
    assert (
        len(locations_a)
        == labeled[["Location", "Latitude", "Longitude"]].drop_duplicates().shape[0]
    )
    assert len(rows_a) == len(labeled)

    # IDs start at L001 and stay identical even when input rows are shuffled
    assert locations_a[0]["location_id"] == "L001"
    assert [loc["location_id"] for loc in locations_a] == [
        loc["location_id"] for loc in locations_b
    ]
    assert [loc["name"] for loc in locations_a] == [loc["name"] for loc in locations_b]
    assert len(rows_b) == len(rows_a)

    # Required keys in locations, risk_monthly, and meta
    assert {"location_id", "name", "latitude", "longitude"}.issubset(
        locations_a[0].keys()
    )
    assert "Review_Rating" not in locations_a[0]
    assert set(rows_a[0].keys()) == {"id", "y", "m", "s", "r", "t", "h", "l", "c", "d"}
    assert set(meta_a.keys()) == {"threshold", "years", "sample", "source"}
    assert meta_a["sample"] is False
    assert "toy.csv" in meta_a["source"]


def test_overrides_resolve_duplicate_names(toy_df: pd.DataFrame) -> None:
    """Duplicate place names are disambiguated via coordinates in overrides."""
    dup = toy_df.copy()
    # Drop any state/zone columns from toy_df so metadata must come from seed + overrides
    dup = dup.drop(
        columns=[
            c for c in ("State", "state", "Zone", "Place_Type", "City") if c in dup.columns
        ]
    )

    distinct_names = dup["Location"].unique()
    assert len(distinct_names) >= 2
    name_a, name_b = distinct_names[0], distinct_names[1]
    dup.loc[dup["Location"] == name_b, "Location"] = name_a

    coords = (
        dup.loc[dup["Location"] == name_a, ["Location", "Latitude", "Longitude"]]
        .drop_duplicates()
        .reset_index(drop=True)
    )
    assert len(coords) == 2

    seed = pd.DataFrame(
        {
            "Location_ID": ["S001", "S002"],
            "Location": [name_a, name_a],
            "City": ["Udaipur", "Jaipur"],
            "State": ["Rajasthan", "Karnataka"],
            "Zone": ["Western", "Southern"],
            "Place_Type": ["Palace", "Palace"],
            "Review_Rating": [4.6, 4.7],
        }
    )
    overrides = pd.DataFrame(
        {
            "Location": [name_a, name_a],
            "Latitude": coords["Latitude"].tolist(),
            "Longitude": coords["Longitude"].tolist(),
            "Location_ID": ["S001", "S002"],
        }
    )

    locations, _, _, _ = build_app_data(dup, seed=seed, overrides=overrides)
    matched = [loc for loc in locations if loc["name"] == name_a]
    assert len(matched) == 2
    assert sorted(loc["state"] for loc in matched) == ["Karnataka", "Rajasthan"]
    assert all("Review_Rating" not in loc for loc in matched)


def test_write_app_data_creates_four_files_in_both_folders(
    toy_df: pd.DataFrame,
    tmp_path: Path,
) -> None:
    """Both output folders receive all four compact JSON files."""
    locations, rows, meta, _ = build_app_data(toy_df, source="toy.csv")
    dir_backend = tmp_path / "backend_data"
    dir_frontend = tmp_path / "frontend_data"

    write_app_data([dir_backend, dir_frontend], locations, rows, meta)

    expected_files = ("locations.json", "risk_monthly.json", "meta.json", "importance.json")
    for folder in (dir_backend, dir_frontend):
        for filename in expected_files:
            file_path = folder / filename
            assert file_path.exists(), f"Missing {file_path}"
            parsed = json.loads(file_path.read_text(encoding="utf-8"))
            assert parsed is not None