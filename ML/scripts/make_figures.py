"""Generate all IEEE-sized figures in ML/artifacts/figures/ from dataset and M2 artifacts."""

from __future__ import annotations

import sys

import _bootstrap  # noqa: F401
import pandas as pd

from tapsi_ml.analysis.figures import (
    class_balance_and_eda,
    confusion_matrices,
    importance_bar,
    monthly_rainfall,
    roc_curves,
    score_distribution,
)
from tapsi_ml.config import load_config, resolve


def main() -> None:
    """Load dataset and training artifacts, then generate all PNG and PDF figures."""
    cfg = load_config()
    dataset_path = resolve(cfg["paths"]["dataset"])
    artifacts_dir = resolve(cfg["paths"]["artifacts"])
    figures_dir = artifacts_dir / "figures"

    required_artifacts = {
        artifacts_dir / "metrics.csv": "python scripts/train_models.py",
        artifacts_dir / "predictions_test.csv": "python scripts/train_models.py",
        artifacts_dir / "importance.csv": "python scripts/train_models.py",
    }

    missing = [
        (path, creator) for path, creator in required_artifacts.items() if not path.exists()
    ]
    if missing:
        for path, creator in missing:
            print(f"Missing artifact: {path} -> run `{creator}` first.")
        sys.exit(1)

    if not dataset_path.exists():
        print(f"Missing dataset: {dataset_path}")
        sys.exit(1)

    df = pd.read_csv(dataset_path)
    metrics_df = pd.read_csv(artifacts_dir / "metrics.csv")
    predictions_df = pd.read_csv(artifacts_dir / "predictions_test.csv")
    importance_df = pd.read_csv(artifacts_dir / "importance.csv")

    saved: list = []
    saved.extend(roc_curves(predictions_df, metrics_df, figures_dir))
    saved.extend(confusion_matrices(predictions_df, figures_dir))
    saved.extend(importance_bar(importance_df, figures_dir))
    saved.extend(class_balance_and_eda(df, figures_dir))
    saved.extend(monthly_rainfall(df, figures_dir))
    saved.extend(score_distribution(df, figures_dir))

    print(f"Saved {len(saved)} figure files in {figures_dir}:")
    for path in saved:
        print(f"  - {path.name}")


if __name__ == "__main__":
    main()