"""Stricter evaluation routines for TAPSI (grouped CV, chronological split, multi-seed, baselines).

Because Safety_Label is a deterministic function of the input features, random
train/test splits allow the same location to appear in both partitions. These
routines evaluate generalization to unseen locations, unseen states, a future
year (2022), multiple random seeds, and simple baselines.
"""

from __future__ import annotations

from collections.abc import Mapping, Sequence
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
from sklearn.base import clone
from sklearn.dummy import DummyClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, f1_score
from sklearn.model_selection import GroupKFold, StratifiedKFold, train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

from tapsi_ml.config import load_config, resolve
from tapsi_ml.labeling.risk_score import make_label, risk_score
from tapsi_ml.models.train_eval import FEATURES, build_models, evaluate

NO_LOC_CODE_FEATURES: list[str] = [f for f in FEATURES if f != "Location_code"]
NO_ID_COORD_FEATURES: list[str] = [
    "Rainfall_mm",
    "Temperature_C",
    "Humidity_percent",
    "Landslide_Risk",
    "Crime_Rate",
    "Tourist_Density",
    "Month",
    "Year",
]

DEFAULT_STRATIFIED_FEATURE_SETS: dict[str, list[str]] = {
    "all_11": list(FEATURES),
    "without_crime": [f for f in FEATURES if f != "Crime_Rate"],
    "without_crime_id_coords": [
        f
        for f in FEATURES
        if f not in {"Crime_Rate", "Location_code", "Year", "Latitude", "Longitude"}
    ],
}


def _select_models(model_names: Sequence[str], seed: int = 42) -> dict[str, Any]:
    """Build requested models from build_models(), skipping any unavailable libraries."""
    available = build_models(seed=seed)
    selected: dict[str, Any] = {}
    for name in model_names:
        if name in available:
            selected[name] = available[name]
    return selected


def attach_state(
    df: pd.DataFrame,
    seed_path: str | Path,
    overrides_path: str | Path | None = None,
) -> pd.DataFrame:
    """Attach State from seed_locations.csv and location_overrides.csv.

    Raises ValueError if any location cannot be matched to a state.
    """
    seed = pd.read_csv(seed_path)
    if "Location" not in seed.columns or "State" not in seed.columns:
        raise ValueError("seed_locations.csv must contain 'Location' and 'State' columns.")

    seed_by_id = (
        seed.set_index("Location_ID") if "Location_ID" in seed.columns else None
    )
    unique_seed = (
        seed.drop_duplicates(subset=["Location"], keep=False).set_index("Location")
    )

    overrides: pd.DataFrame | None = None
    if overrides_path is not None and Path(overrides_path).exists():
        overrides = pd.read_csv(overrides_path)

    keys = df[["Location", "Latitude", "Longitude"]].drop_duplicates().copy()
    state_map: dict[tuple[str, float, float], str] = {}
    missing_places: list[str] = []

    for row in keys.itertuples(index=False):
        key = (str(row.Location), float(row.Latitude), float(row.Longitude))
        matched_state: str | None = None

        if overrides is not None and seed_by_id is not None:
            match = overrides[
                (overrides["Location"] == row.Location)
                & ((overrides["Latitude"] - row.Latitude).abs() < 1e-4)
                & ((overrides["Longitude"] - row.Longitude).abs() < 1e-4)
            ]
            if len(match) > 0:
                loc_id = match.iloc[0]["Location_ID"]
                if loc_id in seed_by_id.index:
                    matched_state = str(seed_by_id.loc[loc_id, "State"])

        if matched_state is None and row.Location in unique_seed.index:
            matched_state = str(unique_seed.loc[row.Location, "State"])

        if not matched_state or matched_state.lower() == "nan":
            missing_places.append(f"{row.Location} ({row.Latitude}, {row.Longitude})")
        else:
            state_map[key] = matched_state

    if missing_places:
        preview = ", ".join(missing_places[:10])
        raise ValueError(
            f"{len(missing_places)} location(s) could not be matched to a State: {preview}"
        )

    out = df.copy()
    out["State"] = [
        state_map[(str(loc), float(lat), float(lon))]
        for loc, lat, lon in zip(out["Location"], out["Latitude"], out["Longitude"])
    ]
    return out


def stratified_cv(
    df: pd.DataFrame,
    model_name: str = "RF",
    feature_sets: Mapping[str, Sequence[str]] | None = None,
    n_splits: int = 5,
    seed: int = 42,
) -> pd.DataFrame:
    """5-fold StratifiedKFold evaluating F1 of the Unsafe class across feature subsets."""
    sets = feature_sets or DEFAULT_STRATIFIED_FEATURE_SETS
    models = _select_models([model_name], seed=seed)
    if model_name not in models:
        raise ValueError(f"Model '{model_name}' is not available.")
    base_model = models[model_name]

    y = df["Safety_Label"].astype(int)
    skf = StratifiedKFold(n_splits=n_splits, shuffle=True, random_state=seed)
    rows: list[dict[str, Any]] = []

    for set_name, cols in sets.items():
        X = df[list(cols)]
        f1_scores: list[float] = []
        for train_idx, test_idx in skf.split(X, y):
            model = clone(base_model)
            model.fit(X.iloc[train_idx], y.iloc[train_idx])
            y_pred = model.predict(X.iloc[test_idx])
            f1_scores.append(
                float(f1_score(y.iloc[test_idx], y_pred, pos_label=0, zero_division=0))
            )
        rows.append(
            {
                "setting": f"stratified_cv ({set_name})",
                "model": model_name,
                "metric": "f1_unsafe",
                "mean": float(np.mean(f1_scores)),
                "std": float(np.std(f1_scores, ddof=1)) if len(f1_scores) > 1 else 0.0,
                "n_folds": int(n_splits),
            }
        )

    return pd.DataFrame(rows)


def place_group_cv(
    df: pd.DataFrame,
    models: Sequence[str] = ("RF", "XGBoost", "CatBoost"),
    n_splits: int = 5,
    seed: int = 42,
) -> pd.DataFrame:
    """5-fold GroupKFold grouped by Location_code (no place in both train and test)."""
    selected = _select_models(models, seed=seed)
    X = df[NO_LOC_CODE_FEATURES]
    y = df["Safety_Label"].astype(int)
    groups = df["Location_code"]
    gkf = GroupKFold(n_splits=n_splits)

    rows: list[dict[str, Any]] = []
    for name, base_model in selected.items():
        accs: list[float] = []
        f1s: list[float] = []
        for train_idx, test_idx in gkf.split(X, y, groups=groups):
            model = clone(base_model)
            model.fit(X.iloc[train_idx], y.iloc[train_idx])
            y_pred = model.predict(X.iloc[test_idx])
            accs.append(float(accuracy_score(y.iloc[test_idx], y_pred)))
            f1s.append(
                float(f1_score(y.iloc[test_idx], y_pred, pos_label=0, zero_division=0))
            )

        for metric_name, vals in (("accuracy", accs), ("f1_unsafe", f1s)):
            rows.append(
                {
                    "setting": "place_group_cv (no_loc_code)",
                    "model": name,
                    "metric": metric_name,
                    "mean": float(np.mean(vals)),
                    "std": float(np.std(vals, ddof=1)) if len(vals) > 1 else 0.0,
                    "n_folds": int(n_splits),
                }
            )

    return pd.DataFrame(rows)


def state_group_cv(
    df: pd.DataFrame,
    models: Sequence[str] = ("RF", "XGBoost", "CatBoost"),
    seed_path: str | Path | None = None,
    overrides_path: str | Path | None = None,
    n_splits: int = 5,
    seed: int = 42,
) -> pd.DataFrame:
    """5-fold GroupKFold grouped by State across two feature sets."""
    cfg = load_config()
    s_path = resolve(seed_path) if seed_path is not None else resolve(cfg["paths"]["seed"])
    o_path = (
        resolve(overrides_path)
        if overrides_path is not None
        else resolve(cfg["paths"]["overrides"])
    )

    df_state = attach_state(df, seed_path=s_path, overrides_path=o_path)
    selected = _select_models(models, seed=seed)
    y = df_state["Safety_Label"].astype(int)
    groups = df_state["State"]
    gkf = GroupKFold(n_splits=n_splits)

    feature_configs = (
        ("state_group_cv (no_loc_code)", NO_LOC_CODE_FEATURES),
        ("state_group_cv (no_id_coords)", NO_ID_COORD_FEATURES),
    )

    rows: list[dict[str, Any]] = []
    for setting_label, cols in feature_configs:
        X = df_state[cols]
        for name, base_model in selected.items():
            accs: list[float] = []
            f1s: list[float] = []
            for train_idx, test_idx in gkf.split(X, y, groups=groups):
                model = clone(base_model)
                model.fit(X.iloc[train_idx], y.iloc[train_idx])
                y_pred = model.predict(X.iloc[test_idx])
                accs.append(float(accuracy_score(y.iloc[test_idx], y_pred)))
                f1s.append(
                    float(
                        f1_score(y.iloc[test_idx], y_pred, pos_label=0, zero_division=0)
                    )
                )

            for metric_name, vals in (("accuracy", accs), ("f1_unsafe", f1s)):
                rows.append(
                    {
                        "setting": setting_label,
                        "model": name,
                        "metric": metric_name,
                        "mean": float(np.mean(vals)),
                        "std": float(np.std(vals, ddof=1)) if len(vals) > 1 else 0.0,
                        "n_folds": int(n_splits),
                    }
                )

    return pd.DataFrame(rows)


def chronological(
    df: pd.DataFrame,
    models: Sequence[str] = ("DT", "RF", "SVM", "XGBoost", "LightGBM", "CatBoost"),
    seed: int = 42,
) -> pd.DataFrame:
    """Train on 2020-2021 and evaluate on 2022."""
    train_mask = df["Year"].isin([2020, 2021])
    test_mask = df["Year"] == 2022
    if not train_mask.any() or not test_mask.any():
        raise ValueError("Dataset must contain rows for 2020/2021 (train) and 2022 (test).")

    X_train, y_train = df.loc[train_mask, FEATURES], df.loc[train_mask, "Safety_Label"].astype(int)
    X_test, y_test = df.loc[test_mask, FEATURES], df.loc[test_mask, "Safety_Label"].astype(int)

    selected = _select_models(models, seed=seed)
    rows: list[dict[str, Any]] = []
    for name, base_model in selected.items():
        model = clone(base_model)
        model.fit(X_train, y_train)
        metrics = evaluate(model, X_test, y_test)
        for metric_name in ("accuracy", "f1_unsafe", "auc"):
            rows.append(
                {
                    "setting": "chronological (train 2020-2021, test 2022)",
                    "model": name,
                    "metric": metric_name,
                    "mean": float(metrics[metric_name]),
                    "std": 0.0,
                    "n_folds": 1,
                }
            )

    return pd.DataFrame(rows)


def seeds(
    df: pd.DataFrame,
    models: Sequence[str] = ("DT", "RF", "SVM", "XGBoost", "LightGBM", "CatBoost"),
    seed_list: Sequence[int] | None = None,
    test_size: float = 0.2,
) -> pd.DataFrame:
    """Repeat the random 80:20 split across multiple seeds and report mean/std."""
    cfg = load_config()
    run_seeds = list(seed_list) if seed_list is not None else [int(s) for s in cfg["training"]["seeds"]]

    X = df[FEATURES]
    y = df["Safety_Label"].astype(int)

    per_model_acc: dict[str, list[float]] = {}
    per_model_f1: dict[str, list[float]] = {}

    for s in run_seeds:
        X_train, X_test, y_train, y_test = train_test_split(
            X, y, test_size=test_size, random_state=s
        )
        selected = _select_models(models, seed=s)
        for name, model in selected.items():
            model.fit(X_train, y_train)
            y_pred = model.predict(X_test)
            per_model_acc.setdefault(name, []).append(float(accuracy_score(y_test, y_pred)))
            per_model_f1.setdefault(name, []).append(
                float(f1_score(y_test, y_pred, pos_label=0, zero_division=0))
            )

    rows: list[dict[str, Any]] = []
    for name in per_model_acc:
        for metric_name, vals in (("accuracy", per_model_acc[name]), ("f1_unsafe", per_model_f1[name])):
            rows.append(
                {
                    "setting": "random_split_multi_seed",
                    "model": name,
                    "metric": metric_name,
                    "mean": float(np.mean(vals)),
                    "std": float(np.std(vals, ddof=1)) if len(vals) > 1 else 0.0,
                    "n_seeds": int(len(run_seeds)),
                }
            )

    return pd.DataFrame(rows)


def baselines(
    df: pd.DataFrame,
    test_size: float = 0.2,
    seed: int = 42,
) -> pd.DataFrame:
    """Evaluate majority, oracle rule (ceiling), and logistic regression baselines on the main split."""
    X = df[FEATURES]
    y = df["Safety_Label"].astype(int)
    idx = np.arange(len(df))

    train_idx, test_idx = train_test_split(idx, test_size=test_size, random_state=seed)
    y_train, y_test = y.iloc[train_idx], y.iloc[test_idx]

    rows: list[dict[str, Any]] = []

    def _record(model_label: str, y_pred: np.ndarray | pd.Series) -> None:
        acc = float(accuracy_score(y_test, y_pred))
        f1 = float(f1_score(y_test, y_pred, pos_label=0, zero_division=0))
        for metric_name, val in (("accuracy", acc), ("f1_unsafe", f1)):
            rows.append(
                {
                    "setting": "baselines (main 80:20 split)",
                    "model": model_label,
                    "metric": metric_name,
                    "mean": val,
                    "std": 0.0,
                    "n_folds": 1,
                }
            )

    # (a) Majority class baseline
    dummy = DummyClassifier(strategy="most_frequent")
    dummy.fit(X.iloc[train_idx], y_train)
    _record("majority_class", dummy.predict(X.iloc[test_idx]))

    # (b) Oracle rule ceiling: recompute the rule formula on the full dataset and evaluate on test split
    oracle_labels = make_label(risk_score(df), quantile=0.5, inclusive=True)
    _record("oracle_rule (ceiling)", oracle_labels.iloc[test_idx])

    # (c) Logistic regression on Crime_Rate only
    lr_crime = make_pipeline(StandardScaler(), LogisticRegression(max_iter=1000, random_state=seed))
    lr_crime.fit(df.iloc[train_idx][["Crime_Rate"]], y_train)
    _record("logreg_crime_only", lr_crime.predict(df.iloc[test_idx][["Crime_Rate"]]))

    # (d) Logistic regression on the 5 rule-input features
    rule_cols = [
        "Rainfall_mm",
        "Humidity_percent",
        "Temperature_C",
        "Landslide_Risk",
        "Crime_Rate",
    ]
    lr_rule = make_pipeline(StandardScaler(), LogisticRegression(max_iter=1000, random_state=seed))
    lr_rule.fit(df.iloc[train_idx][rule_cols], y_train)
    _record("logreg_5_rule_inputs", lr_rule.predict(df.iloc[test_idx][rule_cols]))

    return pd.DataFrame(rows)