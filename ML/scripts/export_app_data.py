"""Export TAPSI dataset to compact JSON files for Backend/data and Frontend/public/data."""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import _bootstrap  # noqa: F401
import pandas as pd

from tapsi_ml.config import load_config, resolve
from tapsi_ml.export.app_data import DEFAULT_IMPORTANCE, build_app_data, write_app_data


def parse_args() -> argparse.Namespace:
    """Parse CLI arguments."""
    cfg = load_config()
    paths = cfg["paths"]
    parser = argparse.ArgumentParser(description="Export TAPSI JSON data for Backend and Frontend.")
    parser.add_argument("--dataset", default=paths["dataset"], help="Path to processed dataset CSV.")
    parser.add_argument("--seed", default=paths["seed"], help="Path to seed_locations.csv.")
    parser.add_argument(
        "--overrides",
        default=paths["overrides"],
        help="Path to location_overrides.csv for duplicate place names.",
    )
    parser.add_argument(
        "--out",
        nargs="+",
        default=paths["app_data_dirs"],
        help="One or more output directories (relative to ML/ if not absolute).",
    )
    return parser.parse_args()


def main() -> None:
    """Build and write app JSON files, then print summary statistics."""
    args = parse_args()
    cfg = load_config()

    dataset_path = resolve(args.dataset)
    seed_path = resolve(args.seed)
    overrides_path = resolve(args.overrides)
    artifacts_dir = resolve(cfg["paths"]["artifacts"])
    out_dirs = [resolve(p) for p in args.out]

    df = pd.read_csv(dataset_path)
    seed = pd.read_csv(seed_path) if seed_path.exists() else None
    overrides = pd.read_csv(overrides_path) if overrides_path.exists() else None

    locations, rows, meta, agreement = build_app_data(
        df,
        seed=seed,
        source=Path(dataset_path).name,
        overrides=overrides,
    )

    importance_path = artifacts_dir / "importance.json"
    if importance_path.exists():
        importance = json.loads(importance_path.read_text(encoding="utf-8"))
        imp_note = f"from {importance_path}"
    else:
        importance = DEFAULT_IMPORTANCE
        imp_note = "paper default values (run train_models.py to replace)"

    written = write_app_data(out_dirs, locations, rows, meta, importance=importance)

    if agreement is not None:
        print(f"formula vs Safety_Label agreement: {agreement:.6f}")
        if agreement < 1.0:
            print("WARNING: agreement is below 1.000000; check Safety_Label against risk_score.")
    else:
        print("formula vs Safety_Label agreement: N/A (Safety_Label column missing)")

    with_state = sum(1 for loc in locations if loc.get("state"))
    print(f"locations: {len(locations)} ({with_state} with state), rows: {len(rows)}")
    print(f"importance: {imp_note}")
    print("written folders:")
    for folder in written:
        print(f"  - {folder}")


if __name__ == "__main__":
    main()