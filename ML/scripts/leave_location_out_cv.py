"""Run all Phase M3 robustness checks and save artifacts/robustness_table.{csv,tex}."""

from __future__ import annotations

import argparse

import _bootstrap  # noqa: F401
import pandas as pd

from tapsi_ml.config import load_config, resolve
from tapsi_ml.models.cross_validation import (
    baselines,
    chronological,
    place_group_cv,
    seeds,
    state_group_cv,
    stratified_cv,
)
from tapsi_ml.models.train_eval import load_dataset


def parse_args() -> argparse.Namespace:
    """Parse CLI arguments."""
    parser = argparse.ArgumentParser(description="Run TAPSI robustness evaluations.")
    parser.add_argument(
        "--quick",
        action="store_true",
        help="Run only Random Forest and 2 seeds for a fast sanity check.",
    )
    return parser.parse_args()


def main() -> None:
    """Execute all robustness settings, print one tidy table, and write CSV/LaTeX outputs."""
    args = parse_args()
    cfg = load_config()

    dataset_path = resolve(cfg["paths"]["dataset"])
    seed_path = resolve(cfg["paths"]["seed"])
    overrides_path = resolve(cfg["paths"]["overrides"])
    artifacts_dir = resolve(cfg["paths"]["artifacts"])
    artifacts_dir.mkdir(parents=True, exist_ok=True)

    train_cfg = cfg["training"]
    test_size = float(train_cfg["test_size"])
    base_seed = int(train_cfg["random_state"])
    all_seeds = [int(s) for s in train_cfg["seeds"]]

    df = load_dataset(dataset_path)

    if args.quick:
        group_models = ("RF",)
        all_models = ("RF",)
        seed_list = all_seeds[:2]
    else:
        group_models = ("RF", "XGBoost", "CatBoost")
        all_models = ("DT", "RF", "SVM", "XGBoost", "LightGBM", "CatBoost")
        seed_list = all_seeds

    tables = [
        stratified_cv(df, model_name="RF", n_splits=5, seed=base_seed),
        place_group_cv(df, models=group_models, n_splits=5, seed=base_seed),
        state_group_cv(
            df,
            models=group_models,
            seed_path=seed_path,
            overrides_path=overrides_path,
            n_splits=5,
            seed=base_seed,
        ),
        chronological(df, models=all_models, seed=base_seed),
        seeds(df, models=all_models, seed_list=seed_list, test_size=test_size),
        baselines(df, test_size=test_size, seed=base_seed),
    ]

    combined = pd.concat(tables, ignore_index=True)
    print(combined.to_string(index=False, float_format=lambda x: f"{x:.4f}"))

    csv_path = artifacts_dir / "robustness_table.csv"
    tex_path = artifacts_dir / "robustness_table.tex"
    combined.to_csv(csv_path, index=False)
    tex_path.write_text(
        combined.to_latex(index=False, float_format="%.4f", na_rep="-"),
        encoding="utf-8",
    )
    print(f"saved: {csv_path} and {tex_path}")
    print(
        "Grouped scores are lower than the random-split scores because unseen places "
        "must be predicted; all of them still measure reproduction of the rule."
    )


if __name__ == "__main__":
    main()