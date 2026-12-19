"""Exploratory state-level comparison between TAPSI rule-based risk and recorded disaster losses.

Compares state-aggregated rule scores and components (E, L, C) against recorded
disaster lives lost per 100k population (2014-15 to 2018-19). Reports Spearman
rank correlations with bootstrap 95% confidence intervals without drawing causal
conclusions.
"""

from __future__ import annotations

from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
from scipy.stats import spearmanr

from tapsi_ml.labeling import risk_score as rs_mod
from tapsi_ml.models.cross_validation import attach_state


def _extract_components(df: pd.DataFrame) -> pd.DataFrame:
    """Compute composite rule score and components (E, L, C) for every row."""
    scores = rs_mod.risk_score(df)

    # Use components() from tapsi_ml.labeling.risk_score if available; otherwise compute directly.
    if hasattr(rs_mod, "components"):
        comps = rs_mod.components(df)
        if isinstance(comps, pd.DataFrame) and {"E", "L", "C"}.issubset(comps.columns):
            return pd.DataFrame(
                {
                    "score": scores,
                    "E": comps["E"],
                    "L": comps["L"],
                    "C": comps["C"],
                },
                index=df.index,
            )

    r_pct = df["Rainfall_mm"].rank(pct=True, method="average")
    h_pct = df["Humidity_percent"].rank(pct=True, method="average")
    t_pct = df["Temperature_C"].rank(pct=True, method="average")
    e_comp = (r_pct + h_pct + t_pct) / 3.0
    l_comp = df["Landslide_Risk"].rank(pct=True, method="average")
    c_comp = df["Crime_Rate"].rank(pct=True, method="average")

    return pd.DataFrame(
        {
            "score": scores,
            "E": e_comp,
            "L": l_comp,
            "C": c_comp,
        },
        index=df.index,
    )


def state_table(
    df: pd.DataFrame,
    disaster_path: str | Path,
    state_panel_path: str | Path,
    seed_path: str | Path,
    overrides_path: str | Path | None = None,
) -> tuple[pd.DataFrame, dict[str, list[str]]]:
    """Build a state-level validation table and report unmatched state names.

    Returns:
        (table_df, unmatched_info)
    """
    df_state = attach_state(df, seed_path=seed_path, overrides_path=overrides_path)
    comp_df = _extract_components(df_state)
    work = pd.concat([df_state, comp_df], axis=1)

    work["_place_key"] = (
        work["Location"].astype(str)
        + "|"
        + work["Latitude"].round(5).astype(str)
        + "|"
        + work["Longitude"].round(5).astype(str)
    )

    agg = (
        work.groupby("State", as_index=False)
        .agg(
            mean_score=("score", "mean"),
            mean_E=("E", "mean"),
            mean_L=("L", "mean"),
            mean_C=("C", "mean"),
            n_places=("_place_key", "nunique"),
        )
        .rename(columns={"State": "state"})
    )

    disaster = pd.read_csv(disaster_path)
    panel = pd.read_csv(state_panel_path)

    # Exact state column matching (accept 'state' or 'State')
    d_state_col = "state" if "state" in disaster.columns else "State"
    p_state_col = "state" if "state" in panel.columns else "State"

    disaster_clean = disaster[[d_state_col, "lives_lost_total"]].rename(
        columns={d_state_col: "state"}
    )
    disaster_clean["lives_lost_total"] = pd.to_numeric(
        disaster_clean["lives_lost_total"], errors="coerce"
    )

    if "population_2022_proj" not in panel.columns:
        raise ValueError("state_panel_2020_2022.csv must contain 'population_2022_proj'.")

    pop_clean = (
        panel[[p_state_col, "population_2022_proj"]]
        .dropna(subset=["population_2022_proj"])
        .drop_duplicates(subset=[p_state_col], keep="first")
        .rename(columns={p_state_col: "state", "population_2022_proj": "population"})
    )
    pop_clean["population"] = pd.to_numeric(pop_clean["population"], errors="coerce")

    dataset_states = set(agg["state"])
    disaster_states = set(disaster_clean["state"].dropna())
    panel_states = set(pop_clean["state"].dropna())

    unmatched: dict[str, list[str]] = {
        "dataset_missing_in_disaster": sorted(dataset_states - disaster_states),
        "disaster_missing_in_dataset": sorted(disaster_states - dataset_states),
        "dataset_missing_in_panel": sorted(dataset_states - panel_states),
    }

    table = agg.merge(disaster_clean, on="state", how="left").merge(
        pop_clean, on="state", how="left"
    )
    table["lives_lost_per_100k"] = (table["lives_lost_total"] / table["population"]) * 100_000.0
    table = table.sort_values("state", ignore_index=True)

    return table, unmatched


def correlations(
    table: pd.DataFrame,
    n_boot: int = 2000,
    seed: int = 42,
) -> pd.DataFrame:
    """Compute Spearman rank correlations with bootstrap 95% CIs against lives_lost_per_100k."""
    rng = np.random.default_rng(seed)

    targets = [
        ("mean_score", "composite rule score"),
        ("mean_E", "environmental risk E (weather)"),
        ("mean_L", "landslide component L (terrain)"),
        ("mean_C", "crime component C (control)"),
    ]

    rows: list[dict[str, Any]] = []
    for col, role in targets:
        valid = table[["lives_lost_per_100k", col]].dropna()
        n_states = int(len(valid))

        if n_states < 3:
            rows.append(
                {
                    "component": col,
                    "role": role,
                    "spearman_rho": np.nan,
                    "p_value": np.nan,
                    "ci_low": np.nan,
                    "ci_high": np.nan,
                    "n_states": n_states,
                }
            )
            continue

        x = valid[col].to_numpy(dtype=float)
        y = valid["lives_lost_per_100k"].to_numpy(dtype=float)
        rho, pval = spearmanr(x, y)

        boot_rhos: list[float] = []
        for _ in range(n_boot):
            idx = rng.integers(0, n_states, size=n_states)
            xb = x[idx]
            yb = y[idx]
            if np.std(xb) == 0 or np.std(yb) == 0:
                continue
            r_b, _ = spearmanr(xb, yb)
            if np.isfinite(r_b):
                boot_rhos.append(float(r_b))

        ci_low = float(np.percentile(boot_rhos, 2.5)) if boot_rhos else np.nan
        ci_high = float(np.percentile(boot_rhos, 97.5)) if boot_rhos else np.nan

        rows.append(
            {
                "component": col,
                "role": role,
                "spearman_rho": float(rho),
                "p_value": float(pval),
                "ci_low": ci_low,
                "ci_high": ci_high,
                "n_states": n_states,
            }
        )

    return pd.DataFrame(rows)