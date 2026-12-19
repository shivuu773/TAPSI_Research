"""Run Phase M6 exploratory state-level validation against recorded disaster losses."""

from __future__ import annotations

import sys

import _bootstrap  # noqa: F401
import pandas as pd

from tapsi_ml.analysis.validation import correlations, state_table
from tapsi_ml.config import load_config, resolve


def main() -> None:
    """Compute state-level validation table and Spearman correlations, then save artifacts."""
    cfg = load_config()
    paths = cfg["paths"]

    dataset_path = resolve(paths["dataset"])
    seed_path = resolve(paths["seed"])
    overrides_path = resolve(paths["overrides"])
    artifacts_dir = resolve(paths["artifacts"])
    artifacts_dir.mkdir(parents=True, exist_ok=True)

    disaster_path = resolve(
        paths.get("disaster_state", "data/external/disaster_state_static_2014_2019.csv")
    )
    panel_path = resolve(
        paths.get("state_panel", "data/external/state_panel_2020_2022.csv")
    )

    missing = [p for p in (dataset_path, seed_path, disaster_path, panel_path) if not p.exists()]
    if missing:
        for p in missing:
            print(f"Missing required file: {p}")
        sys.exit(1)

    df = pd.read_csv(dataset_path)
    table, unmatched = state_table(
        df=df,
        disaster_path=disaster_path,
        state_panel_path=panel_path,
        seed_path=seed_path,
        overrides_path=overrides_path,
    )
    corr_df = correlations(table, n_boot=2000, seed=int(cfg["training"]["random_state"]))

    for label, names in unmatched.items():
        if names:
            print(f"Unmatched ({label}, {len(names)}): {', '.join(names)}")

    print("\nState-level validation table:")
    print(table.to_string(index=False, float_format=lambda x: f"{x:.4f}"))

    print("\nSpearman correlations with lives_lost_per_100k (2000-resample bootstrap 95% CI):")
    print(corr_df.to_string(index=False, float_format=lambda x: f"{x:.4f}"))

    table_out = artifacts_dir / "state_validation_table.csv"
    corr_out = artifacts_dir / "state_validation_correlations.csv"
    table.to_csv(table_out, index=False)
    corr_df.to_csv(corr_out, index=False)
    print(f"\nSaved: {table_out} and {corr_out}")

    n_used = int(corr_df["n_states"].dropna().max()) if not corr_df.empty else 0
    print(
        f"Exploratory: about {n_used} states, state-level aggregation, "
        "disaster data 2014-2019 versus dataset 2020-2022, mixed hazard types. "
        "A correlation does not show that the rule predicts incidents."
    )


if __name__ == "__main__":
    main()