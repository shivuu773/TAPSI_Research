"""Resumable stage-based pipeline to rebuild the TAPSI dataset from raw sources."""

from __future__ import annotations

import argparse
from pathlib import Path

import _bootstrap  # noqa: F401
import pandas as pd

from tapsi_ml.config import load_config, resolve
from tapsi_ml.data.crime_tourism import load_state_panel
from tapsi_ml.data.geocode import geocode_seed
from tapsi_ml.data.landslide import compute_landslide_risk
from tapsi_ml.data.merge import merge_and_label, write_processed_datasets
from tapsi_ml.data.nasa_power import build_climate_table


def _stage_paths(cfg: dict) -> dict[str, Path]:
    paths = cfg["paths"]
    raw_dir = resolve("data/raw")
    raw_dir.mkdir(parents=True, exist_ok=True)
    return {
        "seed": resolve(paths["seed"]),
        "dataset": resolve(paths["dataset"]),
        "state_panel": resolve(paths.get("state_panel", "data/external/state_panel_2020_2022.csv")),
        "geocode_cache": raw_dir / "geocode_cache.json",
        "places_csv": raw_dir / "geocoded_places.csv",
        "nasa_dir": raw_dir / "nasa_power",
        "climate_csv": raw_dir / "climate_monthly.csv",
        "glc_csv": raw_dir / "glc.csv",
        "gsi_tif": raw_dir / "gsi_nlsm.tif",
        "landslide_csv": raw_dir / "landslide_risk.csv",
    }


def run_geocode(p: dict[str, Path]) -> pd.DataFrame:
    df = geocode_seed(p["seed"], p["geocode_cache"])
    df.to_csv(p["places_csv"], index=False)
    print(f"Saved geocoded places: {p['places_csv']}")
    return df


def run_climate(p: dict[str, Path], years: list[int]) -> pd.DataFrame:
    places = pd.read_csv(p["places_csv"])
    df = build_climate_table(places, years=years, cache_dir=p["nasa_dir"])
    df.to_csv(p["climate_csv"], index=False)
    print(f"Saved monthly climate: {p['climate_csv']}")
    return df


def run_landslide(p: dict[str, Path]) -> pd.DataFrame:
    places = pd.read_csv(p["places_csv"])
    df = compute_landslide_risk(places, glc_path=p["glc_csv"], gsi_raster_path=p["gsi_tif"])
    df.to_csv(p["landslide_csv"], index=False)
    print(f"Saved landslide risk: {p['landslide_csv']}")
    return df


def run_merge(p: dict[str, Path], force: bool = False) -> None:
    places = pd.read_csv(p["places_csv"])
    climate = pd.read_csv(p["climate_csv"])
    landslide = pd.read_csv(p["landslide_csv"])
    state_panel = load_state_panel(p["state_panel"])
    final_df, extended_df = merge_and_label(places, climate, landslide, state_panel)
    write_processed_datasets(final_df, extended_df, target_path=p["dataset"], force=force)


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Rebuild TAPSI dataset in resumable stages.")
    sub = parser.add_subparsers(dest="stage", required=True)

    sub.add_parser("geocode", help="Geocode seed_locations.csv (Nominatim + Photon, cached).")
    sub.add_parser("climate", help="Fetch NASA POWER daily data and aggregate to monthly.")
    sub.add_parser("landslide", help="Compute Landslide_Risk from NASA GLC / optional GSI raster.")

    p_merge = sub.add_parser("merge", help="Join all tables, drop missing rows, and label.")
    p_merge.add_argument(
        "--force",
        action="store_true",
        help="Allow overwriting data/processed/TAPSI_final_dataset.csv.",
    )

    p_all = sub.add_parser("all", help="Run geocode -> climate -> landslide -> merge.")
    p_all.add_argument(
        "--force",
        action="store_true",
        help="Allow overwriting data/processed/TAPSI_final_dataset.csv.",
    )
    return parser


def main() -> None:
    args = build_parser().parse_args()
    cfg = load_config()
    p = _stage_paths(cfg)
    years = [int(y) for y in cfg.get("dataset", {}).get("years", [2020, 2021, 2022])]

    if args.stage == "geocode":
        run_geocode(p)
    elif args.stage == "climate":
        run_climate(p, years)
    elif args.stage == "landslide":
        run_landslide(p)
    elif args.stage == "merge":
        run_merge(p, force=bool(args.force))
    elif args.stage == "all":
        run_geocode(p)
        run_climate(p, years)
        run_landslide(p)
        run_merge(p, force=bool(args.force))


if __name__ == "__main__":
    main()