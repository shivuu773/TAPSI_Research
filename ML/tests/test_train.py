"""Unit tests for classifier training, evaluation, and artifact generation."""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np
import pandas as pd

from tapsi_ml.labeling.risk_score import make_label, risk_score
from tapsi_ml.models.train_eval import (
    FEATURES,
    load_dataset,
    run,
    unsafe_probability,
    wilson_interval,
)


def _write_labelled_toy_csv(toy_df: pd.DataFrame, path: Path) -> Path:
    """Save a labelled copy of toy_df (test data, not real) to CSV."""
    df = toy_df.copy()
    df["Safety_Label"] = make_label(risk_score(df))
    df.to_csv(path, index=False)
    return path


def test_load_dataset_adds_location_code(toy_df: pd.DataFrame, tmp_path: Path) -> None:
    """load_dataset adds Location_code with one unique code per distinct place."""
    csv_path = _write_labelled_toy_csv(toy_df, tmp_path / "toy.csv")
    loaded = load_dataset(csv_path)
    assert "Location_code" in loaded.columns
    expected_places = loaded[["Location", "Latitude", "Longitude"]].drop_duplicates().shape[0]
    assert loaded["Location_code"].nunique() == expected_places


def test_wilson_interval_contains_estimate() -> None:
    """Wilson 95% interval bounds the observed proportion."""
    low, high = wilson_interval(85, 100)
    assert 0.0 <= low < 0.85 < high <= 1.0


def test_unsafe_probability_respects_class_order() -> None:
    """unsafe_probability selects class 0 even when model.classes_ is [1, 0]."""

    class _DummyModel:
        classes_ = np.array([1, 0])

        def predict_proba(self, X: np.ndarray) -> np.ndarray:
            return np.array([[0.8, 0.2], [0.3, 0.7]])

    probs = unsafe_probability(_DummyModel(), np.zeros((2, 1)))
    assert np.allclose(probs, [0.2, 0.7])


def test_run_writes_artifacts_and_metrics(toy_df: pd.DataFrame, tmp_path: Path) -> None:
    """run() writes all expected artifact files and includes DT, RF, SVM, and SVM_unscaled."""
    csv_path = _write_labelled_toy_csv(toy_df, tmp_path / "toy.csv")
    out_dir = tmp_path / "artifacts"

    metrics_df = run(dataset=csv_path, out_dir=out_dir, test_size=0.2, seed=42, repeats=3)

    expected_files = [
        "metrics.csv",
        "predictions_test.csv",
        "safety_model.joblib",
        "model_meta.json",
        "importance.json",
        "importance.csv",
        "importance_impurity.csv",
    ]
    for filename in expected_files:
        assert (out_dir / filename).exists(), f"Missing artifact: {filename}"

    meta = json.loads((out_dir / "model_meta.json").read_text(encoding="utf-8"))
    assert meta["feature_order"] == FEATURES
    assert meta["model"] != "SVM_unscaled"

    models_present = set(metrics_df["model"])
    assert {"DT", "RF", "SVM", "SVM_unscaled"}.issubset(models_present)