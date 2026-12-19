"""Unit tests for the rule-based risk score and sensitivity analysis."""

from __future__ import annotations

import numpy as np
import pandas as pd
import pytest

from tapsi_ml.analysis.sensitivity import check_reproduction, sensitivity_table
from tapsi_ml.labeling.risk_score import make_label, risk_score


def test_labels_are_binary_and_balanced(toy_df: pd.DataFrame) -> None:
    """Labels produced by the median rule are binary and roughly 50/50."""
    scores = risk_score(toy_df)
    labels = make_label(scores)
    assert set(labels.unique()).issubset({0, 1})
    assert abs(float(labels.mean()) - 0.5) < 0.05


def test_raising_crime_rate_never_lowers_score(toy_df: pd.DataFrame) -> None:
    """Increasing a row's Crime_Rate must not decrease that row's risk score."""
    base_scores = risk_score(toy_df)
    modified = toy_df.copy()
    modified.loc[0, "Crime_Rate"] = float(modified["Crime_Rate"].max()) + 100.0
    new_scores = risk_score(modified)
    assert new_scores.iloc[0] >= base_scores.iloc[0]


def test_hand_computed_three_row_example() -> None:
    """Verify exact arithmetic on a 3-row example."""
    # Inputs:
    #   Row 0: Rainfall=10, Humidity=30, Temp=20, Crime=100, Landslide=0
    #   Row 1: Rainfall=20, Humidity=50, Temp=25, Crime=200, Landslide=1
    #   Row 2: Rainfall=30, Humidity=70, Temp=30, Crime=300, Landslide=2
    #
    # Median(Temp) = 25 -> |Temp - 25| = [5, 0, 5]
    #   P(|Temp - 25|) with method='average' = [2.5/3, 1/3, 2.5/3] = [5/6, 1/3, 5/6]
    #   P(Rainfall) = [1/3, 2/3, 1.0]
    #   P(Humidity) = [1/3, 2/3, 1.0]
    #   P(Crime)    = [1/3, 2/3, 1.0]
    #   L = Landslide / 2 = [0.0, 0.5, 1.0]
    #
    # E = 0.6*P(Rain) + 0.2*P(Hum) + 0.2*P(|Temp - med|):
    #   Row 0: 0.6*(1/3) + 0.2*(1/3) + 0.2*(5/6) = 13/30
    #   Row 1: 0.6*(2/3) + 0.2*(2/3) + 0.2*(1/3) = 0.6
    #   Row 2: 0.6*(1.0) + 0.2*(1.0) + 0.2*(5/6) = 29/30
    #
    # score = 0.5*E + 0.375*C + 0.125*L:
    #   Row 0: 0.5*(13/30) + 0.375*(1/3) + 0.125*(0.0) = 13/60 + 0.125 = 0.3416666667
    #   Row 1: 0.5*(0.6)   + 0.375*(2/3) + 0.125*(0.5) = 0.3 + 0.25 + 0.0625 = 0.6125
    #   Row 2: 0.5*(29/30) + 0.375*(1.0) + 0.125*(1.0) = 29/60 + 0.5 = 0.9833333333
    df = pd.DataFrame(
        {
            "Rainfall_mm": [10.0, 20.0, 30.0],
            "Humidity_percent": [30.0, 50.0, 70.0],
            "Temperature_C": [20.0, 25.0, 30.0],
            "Crime_Rate": [100.0, 200.0, 300.0],
            "Landslide_Risk": [0, 1, 2],
        }
    )
    scores = risk_score(df)
    expected = np.array([13.0 / 60.0 + 0.125, 0.6125, 29.0 / 60.0 + 0.5])
    assert np.allclose(scores.to_numpy(), expected, atol=1e-9)

    labels = make_label(scores)
    assert labels.tolist() == [1, 1, 0]


def test_nan_raises_value_error(toy_df: pd.DataFrame) -> None:
    """NaN in any required input column must raise ValueError instead of imputing."""
    broken = toy_df.copy()
    broken.loc[0, "Rainfall_mm"] = np.nan
    with pytest.raises(ValueError, match="NaN"):
        risk_score(broken)


def test_check_reproduction_exact_and_non_exact(toy_df: pd.DataFrame) -> None:
    """check_reproduction returns exact=True for rule labels and False for altered weights."""
    df_exact = toy_df.copy()
    df_exact["Safety_Label"] = make_label(risk_score(df_exact))
    res_exact = check_reproduction(df_exact)
    assert res_exact["exact"] is True
    assert res_exact["agreement"] == 1.0

    df_other = toy_df.copy()
    df_other["Safety_Label"] = make_label(risk_score(df_other, weights=(0.1, 0.8, 0.1)))
    res_other = check_reproduction(df_other)
    assert res_other["exact"] is False
    assert res_other["agreement"] < 1.0


def test_sensitivity_table_has_eight_rows(toy_df: pd.DataFrame) -> None:
    """sensitivity_table returns all 8 specified variants."""
    table = sensitivity_table(toy_df)
    assert len(table) == 8
    assert list(table.columns) == ["variant", "agreement_with_base", "safe_share"]