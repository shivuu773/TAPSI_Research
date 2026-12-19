"""Train and evaluate the six TAPSI classifiers and compute feature importance.

Note on interpretation:
The Safety_Label target is a deterministic function of the input features.
High accuracy here means the classifiers reproduce the rule-based label;
it is not evidence of predicting real-world safety incidents.
"""

from __future__ import annotations

import json
import math
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.inspection import permutation_importance
from sklearn.metrics import (
    accuracy_score,
    f1_score,
    make_scorer,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVC
from sklearn.tree import DecisionTreeClassifier

FEATURES: list[str] = [
    "Rainfall_mm",
    "Temperature_C",
    "Humidity_percent",
    "Landslide_Risk",
    "Crime_Rate",
    "Tourist_Density",
    "Latitude",
    "Longitude",
    "Year",
    "Month",
    "Location_code",
]

DISPLAY: dict[str, str] = {
    "Rainfall_mm": "Rainfall",
    "Temperature_C": "Temperature",
    "Humidity_percent": "Humidity",
    "Landslide_Risk": "Landslide risk",
    "Crime_Rate": "Crime rate",
    "Tourist_Density": "Tourist density",
    "Latitude": "Latitude",
    "Longitude": "Longitude",
    "Year": "Year",
    "Month": "Month",
    "Location_code": "Location",
}

REQUIRED_RAW_COLUMNS: tuple[str, ...] = (
    "Location",
    "Latitude",
    "Longitude",
    "Year",
    "Month",
    "Rainfall_mm",
    "Temperature_C",
    "Humidity_percent",
    "Landslide_Risk",
    "Crime_Rate",
    "Tourist_Density",
    "Safety_Label",
)


def load_dataset(path: str | Path) -> pd.DataFrame:
    """Load the dataset CSV and assign an integer Location_code per distinct place."""
    df = pd.read_csv(path)
    missing = [col for col in REQUIRED_RAW_COLUMNS if col not in df.columns]
    if missing:
        raise ValueError(f"Missing required columns in dataset: {', '.join(missing)}")

    nan_cols = [col for col in REQUIRED_RAW_COLUMNS if df[col].isna().any()]
    if nan_cols:
        raise ValueError(
            f"NaN values found in required columns (imputation is disabled): {', '.join(nan_cols)}"
        )

    out = df.copy()
    out["Location_code"] = (
        out.groupby(["Location", "Latitude", "Longitude"], sort=True).ngroup().astype(int)
    )
    return out


def build_models(seed: int = 42) -> dict[str, Any]:
    """Build the six classifiers with paper hyperparameters, skipping uninstalled libraries."""
    models: dict[str, Any] = {
        "DT": DecisionTreeClassifier(criterion="gini", random_state=seed),
        "RF": RandomForestClassifier(n_estimators=100, random_state=seed),
        "SVM": make_pipeline(
            StandardScaler(),
            SVC(kernel="rbf", C=1.0, gamma="scale", probability=True, random_state=seed),
        ),
    }

    try:
        from xgboost import XGBClassifier

        models["XGBoost"] = XGBClassifier(
            objective="binary:logistic",
            eval_metric="logloss",
            random_state=seed,
        )
    except ImportError:
        print("Skipping XGBoost: xgboost is not installed.")

    try:
        from lightgbm import LGBMClassifier

        models["LightGBM"] = LGBMClassifier(
            boosting_type="gbdt",
            learning_rate=0.1,
            n_estimators=100,
            num_leaves=31,
            random_state=seed,
            verbose=-1,
        )
    except ImportError:
        print("Skipping LightGBM: lightgbm is not installed.")

    try:
        from catboost import CatBoostClassifier

        models["CatBoost"] = CatBoostClassifier(
            random_seed=seed,
            verbose=0,
            allow_writing_files=False,
        )
    except ImportError:
        print("Skipping CatBoost: catboost is not installed.")

    return models


def wilson_interval(successes: int, n: int, z: float = 1.96) -> tuple[float, float]:
    """Compute the Wilson 95% confidence interval for a binomial proportion."""
    if n <= 0:
        raise ValueError("n must be positive for Wilson interval.")
    p = successes / n
    denom = 1.0 + (z * z) / n
    center = (p + (z * z) / (2.0 * n)) / denom
    margin = (z / denom) * math.sqrt((p * (1.0 - p)) / n + (z * z) / (4.0 * n * n))
    return (max(0.0, center - margin), min(1.0, center + margin))


def unsafe_probability(model: Any, X: pd.DataFrame | np.ndarray) -> np.ndarray:
    """Return P(Unsafe) = P(class 0) using model.classes_ to locate class 0."""
    classes = list(model.classes_)
    if 0 not in classes:
        raise ValueError(f"Class 0 (Unsafe) not found in model.classes_: {classes}")
    idx = classes.index(0)
    probs = model.predict_proba(X)
    return np.asarray(probs[:, idx], dtype=float)


def evaluate(model: Any, X: pd.DataFrame, y: pd.Series) -> dict[str, Any]:
    """Evaluate a fitted classifier with Unsafe (class 0) as the positive class."""
    y_true = y.to_numpy(dtype=int)
    y_pred = np.asarray(model.predict(X), dtype=int)
    p_unsafe = unsafe_probability(model, X)

    n = len(y_true)
    correct = int((y_true == y_pred).sum())
    acc = float(accuracy_score(y_true, y_pred))
    ci_low, ci_high = wilson_interval(correct, n)

    y_true_unsafe = (y_true == 0).astype(int)
    y_pred_unsafe = (y_pred == 0).astype(int)

    tp = int(((y_true == 0) & (y_pred == 0)).sum())
    fp = int(((y_true == 1) & (y_pred == 0)).sum())
    fn = int(((y_true == 0) & (y_pred == 1)).sum())
    tn = int(((y_true == 1) & (y_pred == 1)).sum())

    auc = float(roc_auc_score(y_true_unsafe, p_unsafe)) if len(np.unique(y_true_unsafe)) == 2 else float("nan")

    return {
        "accuracy": acc,
        "acc_ci_low": ci_low,
        "acc_ci_high": ci_high,
        "precision_unsafe": float(precision_score(y_true_unsafe, y_pred_unsafe, zero_division=0)),
        "recall_unsafe": float(recall_score(y_true_unsafe, y_pred_unsafe, zero_division=0)),
        "f1_unsafe": float(f1_score(y_true_unsafe, y_pred_unsafe, zero_division=0)),
        "auc": auc,
        "TP": tp,
        "FP": fp,
        "FN": fn,
        "TN": tn,
    }


def _compute_rf_importance(
    rf_model: RandomForestClassifier,
    X_test: pd.DataFrame,
    y_test: pd.Series,
    repeats: int,
    seed: int,
) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Compute permutation importance on test set (F1 for Unsafe) and impurity importance."""
    scorer = make_scorer(f1_score, pos_label=0, zero_division=0)
    perm = permutation_importance(
        rf_model,
        X_test,
        y_test,
        n_repeats=repeats,
        scoring=scorer,
        random_state=seed,
    )
    perm_df = pd.DataFrame(
        {
            "feature_key": FEATURES,
            "feature": [DISPLAY[f] for f in FEATURES],
            "mean": perm.importances_mean,
            "std": perm.importances_std,
        }
    ).sort_values("mean", ascending=False, ignore_index=True)

    imp_df = pd.DataFrame(
        {
            "feature_key": FEATURES,
            "feature": [DISPLAY[f] for f in FEATURES],
            "importance": rf_model.feature_importances_,
        }
    ).sort_values("importance", ascending=False, ignore_index=True)

    return perm_df, imp_df


def run(
    dataset: str | Path,
    out_dir: str | Path,
    test_size: float = 0.2,
    seed: int = 42,
    repeats: int = 20,
) -> pd.DataFrame:
    """Train all classifiers, save artifacts, and return the sorted metrics table."""
    out_path = Path(out_dir)
    out_path.mkdir(parents=True, exist_ok=True)

    df = load_dataset(dataset)
    X = df[FEATURES]
    y = df["Safety_Label"].astype(int)

    X_train, X_test, y_train, y_test = train_test_split(
        X,
        y,
        test_size=test_size,
        random_state=seed,
    )

    models = build_models(seed=seed)
    fitted_models: dict[str, Any] = {}
    metric_rows: list[dict[str, Any]] = []
    pred_frames: list[pd.DataFrame] = []

    for name, model in models.items():
        model.fit(X_train, y_train)
        fitted_models[name] = model
        metrics = evaluate(model, X_test, y_test)
        metric_rows.append({"model": name, **metrics, "note": ""})
        pred_frames.append(
            pd.DataFrame(
                {
                    "y_true": y_test.to_numpy(dtype=int),
                    "model": name,
                    "p_unsafe": unsafe_probability(model, X_test),
                }
            )
        )

    svm_unscaled = SVC(kernel="rbf", C=1.0, gamma="scale", probability=True, random_state=seed)
    svm_unscaled.fit(X_train, y_train)
    unscaled_metrics = evaluate(svm_unscaled, X_test, y_test)
    metric_rows.append(
        {
            "model": "SVM_unscaled",
            **unscaled_metrics,
            "note": "diagnostic only, not standardised",
        }
    )
    pred_frames.append(
        pd.DataFrame(
            {
                "y_true": y_test.to_numpy(dtype=int),
                "model": "SVM_unscaled",
                "p_unsafe": unsafe_probability(svm_unscaled, X_test),
            }
        )
    )

    metrics_df = pd.DataFrame(metric_rows).sort_values("f1_unsafe", ascending=False, ignore_index=True)
    metrics_df.to_csv(out_path / "metrics.csv", index=False)

    predictions_df = pd.concat(pred_frames, ignore_index=True)
    predictions_df.to_csv(out_path / "predictions_test.csv", index=False)

    eligible_df = metrics_df[metrics_df["model"] != "SVM_unscaled"]
    best_row = eligible_df.iloc[0].to_dict()
    best_name = str(best_row["model"])
    joblib.dump(fitted_models[best_name], out_path / "safety_model.joblib")

    best_metrics = {
        k: (int(v) if k in {"TP", "FP", "FN", "TN"} else float(v))
        for k, v in best_row.items()
        if k not in {"model", "note"}
    }
    meta = {
        "model": best_name,
        "feature_order": list(FEATURES),
        "class_coding": {"1": "Safe", "0": "Unsafe"},
        "seed": int(seed),
        "test_size": float(test_size),
        "train_size": int(len(X_train)),
        "test_size_rows": int(len(X_test)),
        "metrics": best_metrics,
    }
    (out_path / "model_meta.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")

    rf_model = fitted_models["RF"]
    perm_df, imp_df = _compute_rf_importance(rf_model, X_test, y_test, repeats=repeats, seed=seed)
    perm_df.to_csv(out_path / "importance.csv", index=False)
    imp_df.to_csv(out_path / "importance_impurity.csv", index=False)

    importance_json = [
        {
            "feature": str(row["feature"]),
            "value": round(float(row["mean"]), 6),
            "std": round(float(row["std"]), 6),
        }
        for _, row in perm_df.iterrows()
    ]
    (out_path / "importance.json").write_text(json.dumps(importance_json, indent=2), encoding="utf-8")

    print(metrics_df.to_string(index=False, float_format=lambda x: f"{x:.4f}"))
    print("Accuracy here means the models reproduce the rule-based label; it is not evidence of predicting real incidents.")

    return metrics_df