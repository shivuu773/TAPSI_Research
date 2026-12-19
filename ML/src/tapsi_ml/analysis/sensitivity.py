"""Verification of exact label reproduction and weight/threshold sensitivity analysis."""

from __future__ import annotations

from typing import Any

import pandas as pd

from tapsi_ml.labeling.risk_score import (
    ENV_WEIGHTS,
    LABEL_WEIGHTS,
    make_label,
    risk_score,
)

RANK_METHODS: tuple[str, ...] = ("average", "min", "max", "dense", "first")


def check_reproduction(df: pd.DataFrame) -> dict[str, Any]:
    """Check whether the rule-based formula reproduces Safety_Label exactly."""
    if "Safety_Label" not in df.columns:
        raise ValueError("Missing required column: Safety_Label")
    if df["Safety_Label"].isna().any():
        raise ValueError("Safety_Label contains NaN values.")

    target = df["Safety_Label"].astype(int)
    best_agreement = -1.0
    best_variant = ""

    for method in RANK_METHODS:
        scores = risk_score(df, weights=LABEL_WEIGHTS, env_weights=ENV_WEIGHTS, method=method)
        for inclusive in (True, False):
            pred = make_label(scores, quantile=0.5, inclusive=inclusive)
            agreement = float((pred == target).mean())
            op = "<= median" if inclusive else "< median"
            variant = f"rank={method}, {op}"
            if agreement > best_agreement:
                best_agreement = agreement
                best_variant = variant

    return {
        "agreement": best_agreement,
        "variant": best_variant,
        "exact": bool(best_agreement == 1.0),
    }


def sensitivity_table(df: pd.DataFrame) -> pd.DataFrame:
    """Compare the base rule against 7 weight and threshold alternatives."""
    base_scores = risk_score(df, weights=LABEL_WEIGHTS, env_weights=ENV_WEIGHTS)
    base_label = make_label(base_scores, quantile=0.5, inclusive=True)

    variants: list[tuple[str, tuple[float, float, float], float]] = [
        ("base (0.50 / 0.375 / 0.125, median)", LABEL_WEIGHTS, 0.5),
        ("threshold: 40th percentile", LABEL_WEIGHTS, 0.4),
        ("threshold: 60th percentile", LABEL_WEIGHTS, 0.6),
        ("equal weights", (1.0 / 3.0, 1.0 / 3.0, 1.0 / 3.0), 0.5),
        ("environment-heavy (0.60 / 0.30 / 0.10)", (0.60, 0.30, 0.10), 0.5),
        ("crime-heavy (0.40 / 0.50 / 0.10)", (0.40, 0.50, 0.10), 0.5),
        ("landslide-heavy (0.40 / 0.30 / 0.30)", (0.40, 0.30, 0.30), 0.5),
        ("no landslide (0.5714 / 0.4286 / 0)", (0.5714, 0.4286, 0.0), 0.5),
    ]

    rows: list[dict[str, Any]] = []
    for name, weights, quantile in variants:
        scores = risk_score(df, weights=weights, env_weights=ENV_WEIGHTS)
        labels = make_label(scores, quantile=quantile, inclusive=True)
        rows.append(
            {
                "variant": name,
                "agreement_with_base": float((labels == base_label).mean()),
                "safe_share": float(labels.mean()),
            }
        )

    return pd.DataFrame(rows)