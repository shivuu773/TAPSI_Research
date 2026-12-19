"""Train and evaluate the six TAPSI classifiers using settings from configs/config.yaml."""

from __future__ import annotations

import _bootstrap  # noqa: F401

from tapsi_ml.config import load_config, resolve
from tapsi_ml.models.train_eval import run


def main() -> None:
    """Load config and run the training and evaluation pipeline."""
    cfg = load_config()
    dataset_path = resolve(cfg["paths"]["dataset"])
    artifacts_dir = resolve(cfg["paths"]["artifacts"])
    train_cfg = cfg["training"]

    run(
        dataset=dataset_path,
        out_dir=artifacts_dir,
        test_size=float(train_cfg["test_size"]),
        seed=int(train_cfg["random_state"]),
        repeats=int(train_cfg["permutation_repeats"]),
    )


if __name__ == "__main__":
    main()