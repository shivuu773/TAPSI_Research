"""Rule-based safety risk score and binary labeler (TAPSI paper Section IV-B).

Formula computed over the full dataset:
    P(x) = x.rank(pct=True, method="average")
    E = 0.6 * P(Rainfall_mm)
      + 0.2 * P(Humidity_percent)
      + 0.2 * P(|Temperature_C - median(Temperature_C)|)
    C = P(Crime_Rate)
    L = Landslide_Risk / 2.0
    score = 0.5 * E + 0.375 * C + 0.125 * L

The weights (0.5, 0.375, 0.125) correspond to (0.4, 0.3, 0.1) rescaled by 0.8
after dropping the 20% tourist-feedback component. A row is labelled Safe (1)
when score <= median(score), and Unsafe (0) otherwise.
"""

from __future__ import annotations

from collections.abc import Sequence

import pandas as pd

LABEL_WEIGHTS: tuple[float, float, float] = (0.5, 0.375, 0.125)
ENV_WEIGHTS: tuple[float, float, float] = (0.6, 0.2, 0.2)

ENV_COLUMNS: tuple[str, ...] = (
    "Rainfall_mm",
    "Humidity_percent",
    "Temperature_C",
)
REQUIRED_COLUMNS: tuple[str, ...] = (
    *ENV_COLUMNS,
    "Crime_Rate",
    "Landslide_Risk",
)


def _validate_columns(df: pd.DataFrame, columns: Sequence[str]) -> None:
    """Raise ValueError if any required column is missing or contains NaN."""
    missing = [col for col in columns if col not in df.columns]
    if missing:
        raise ValueError(f"Missing required columns: {', '.join(missing)}")

    nan_cols = [col for col in columns if df[col].isna().any()]
    if nan_cols:
        raise ValueError(
            f"NaN values found in required columns (imputation is disabled): {', '.join(nan_cols)}"
        )


def pct(series: pd.Series, method: str = "average") -> pd.Series:
    """Return percentile ranks in (0, 1] using the specified tie-breaking method."""
    if series.isna().any():
        raise ValueError(f"Series '{series.name}' contains NaN values.")
    return series.rank(pct=True, method=method)


def environmental_risk(
    df: pd.DataFrame,
    env_weights: tuple[float, float, float] = ENV_WEIGHTS,
    method: str = "average",
) -> pd.Series:
    """Compute the environmental risk component E from rainfall, humidity, and temperature deviation."""
    _validate_columns(df, ENV_COLUMNS)
    w_rain, w_hum, w_temp = env_weights
    temp_dev = (df["Temperature_C"] - df["Temperature_C"].median()).abs()
    return (
        w_rain * pct(df["Rainfall_mm"], method=method)
        + w_hum * pct(df["Humidity_percent"], method=method)
        + w_temp * pct(temp_dev, method=method)
    )


def risk_score(
    df: pd.DataFrame,
    weights: tuple[float, float, float] = LABEL_WEIGHTS,
    env_weights: tuple[float, float, float] = ENV_WEIGHTS,
    method: str = "average",
) -> pd.Series:
    """Compute the composite rule-based risk score in [0, 1]."""
    _validate_columns(df, REQUIRED_COLUMNS)
    w_env, w_crime, w_landslide = weights
    env = environmental_risk(df, env_weights=env_weights, method=method)
    crime = pct(df["Crime_Rate"], method=method)
    landslide = df["Landslide_Risk"].astype(float) / 2.0
    return w_env * env + w_crime * crime + w_landslide * landslide


def threshold(score: pd.Series, quantile: float = 0.5) -> float:
    """Return the quantile cutoff used to separate Safe from Unsafe."""
    if score.isna().any():
        raise ValueError("Risk score series contains NaN values.")
    return float(score.quantile(quantile))


def make_label(
    score: pd.Series,
    quantile: float = 0.5,
    inclusive: bool = True,
) -> pd.Series:
    """Convert risk scores to binary labels: 1 = Safe, 0 = Unsafe."""
    cutoff = threshold(score, quantile=quantile)
    safe = score <= cutoff if inclusive else score < cutoff
    return safe.astype(int)