"""Generate IEEE-sized publication figures (600 dpi PNG + vector PDF) for TAPSI.

Style conventions:
- Matplotlib only with Agg backend.
- Serif font ('Liberation Serif' with 'Times New Roman' / 'DejaVu Serif' fallback), 8 pt text.
- Single-column width: 3.5 in; double-column width: 7.16 in.
- Colour-blind-safe palette: Safe = #2B6CB0 (blue), Unsafe = #D97706 (orange).
- No titles inside figures (IEEE papers use captions).
"""

from __future__ import annotations

from pathlib import Path

import matplotlib

matplotlib.use("Agg")

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from sklearn.metrics import roc_auc_score, roc_curve

from tapsi_ml.labeling.risk_score import risk_score, threshold

SINGLE_COL_IN: float = 3.5
DOUBLE_COL_IN: float = 7.16

SAFE_COLOR: str = "#2B6CB0"
UNSAFE_COLOR: str = "#D97706"

# Colour-blind-friendly palette for the six classifiers (no red/green pairs)
MODEL_COLORS: dict[str, str] = {
    "CatBoost": "#0072B2",
    "XGBoost": "#D97706",
    "LightGBM": "#56B4E9",
    "RF": "#7C3AED",
    "DT": "#0F766E",
    "SVM": "#475569",
}

MODEL_ORDER: tuple[str, ...] = ("CatBoost", "XGBoost", "LightGBM", "RF", "DT", "SVM")


def _apply_ieee_style() -> None:
    """Configure matplotlib rcParams for IEEE two-column print readability."""
    plt.rcParams.update(
        {
            "font.family": "serif",
            "font.serif": ["Liberation Serif", "Times New Roman", "DejaVu Serif"],
            "font.size": 8,
            "axes.labelsize": 8,
            "axes.titlesize": 8,
            "xtick.labelsize": 7,
            "ytick.labelsize": 7,
            "legend.fontsize": 6.8,
            "axes.linewidth": 0.6,
            "grid.linewidth": 0.4,
            "lines.linewidth": 1.1,
            "savefig.bbox": "tight",
            "savefig.pad_inches": 0.04,
            "pdf.fonttype": 42,
        }
    )


def _save_fig(fig: plt.Figure, out_dir: Path, stem: str) -> list[Path]:
    """Save a figure as both 600 dpi PNG and vector PDF, then close it."""
    out_dir.mkdir(parents=True, exist_ok=True)
    png_path = out_dir / f"{stem}.png"
    pdf_path = out_dir / f"{stem}.pdf"
    fig.savefig(png_path, dpi=600)
    fig.savefig(pdf_path)
    plt.close(fig)
    return [png_path, pdf_path]


def roc_curves(
    predictions_df: pd.DataFrame,
    metrics_df: pd.DataFrame,
    out_dir: str | Path,
) -> list[Path]:
    """Plot single-column ROC curves for the six classifiers (excluding SVM_unscaled)."""
    _apply_ieee_style()
    fig, ax = plt.subplots(figsize=(SINGLE_COL_IN, 2.7))

    auc_lookup = {
        str(row["model"]): float(row["auc"])
        for _, row in metrics_df.iterrows()
        if str(row["model"]) != "SVM_unscaled"
    }

    present = [m for m in MODEL_ORDER if m in set(predictions_df["model"])]
    for model_name in present:
        sub = predictions_df[predictions_df["model"] == model_name]
        y_unsafe = (sub["y_true"].to_numpy(dtype=int) == 0).astype(int)
        p_unsafe = sub["p_unsafe"].to_numpy(dtype=float)
        fpr, tpr, _ = roc_curve(y_unsafe, p_unsafe)
        auc_val = auc_lookup.get(model_name, float(roc_auc_score(y_unsafe, p_unsafe)))
        ax.plot(
            fpr,
            tpr,
            label=f"{model_name} (AUC = {auc_val:.4f})",
            color=MODEL_COLORS.get(model_name, "#334155"),
        )

    ax.plot([0, 1], [0, 1], linestyle="--", color="#94A3B8", linewidth=0.8, label="Random (0.5000)")
    ax.set_xlim(0.0, 1.0)
    ax.set_ylim(0.0, 1.02)
    ax.set_xlabel("False positive rate (Safe misclassified as Unsafe)")
    ax.set_ylabel("True positive rate (Unsafe recall)")
    ax.grid(True, linestyle=":", alpha=0.5)
    ax.legend(loc="lower right", frameon=True, framealpha=0.92, edgecolor="#CBD5E1")

    return _save_fig(fig, Path(out_dir), "roc_curves")


def confusion_matrices(
    predictions_df: pd.DataFrame,
    out_dir: str | Path,
) -> list[Path]:
    """Plot a 2x3 double-column grid of confusion matrices for the six classifiers."""
    _apply_ieee_style()
    fig, axes = plt.subplots(2, 3, figsize=(DOUBLE_COL_IN, 4.1))
    axes_flat = axes.ravel()

    present = [m for m in MODEL_ORDER if m in set(predictions_df["model"])]
    for idx, ax in enumerate(axes_flat):
        if idx >= len(present):
            ax.axis("off")
            continue

        model_name = present[idx]
        sub = predictions_df[predictions_df["model"] == model_name]
        y_true_unsafe = (sub["y_true"].to_numpy(dtype=int) == 0).astype(int)
        y_pred_unsafe = (sub["p_unsafe"].to_numpy(dtype=float) >= 0.5).astype(int)

        # Rows: actual [Unsafe, Safe]; Cols: predicted [Unsafe, Safe]
        tp = int(((y_true_unsafe == 1) & (y_pred_unsafe == 1)).sum())
        fn = int(((y_true_unsafe == 1) & (y_pred_unsafe == 0)).sum())
        fp = int(((y_true_unsafe == 0) & (y_pred_unsafe == 1)).sum())
        tn = int(((y_true_unsafe == 0) & (y_pred_unsafe == 0)).sum())
        cm = np.array([[tp, fn], [fp, tn]], dtype=int)

        ax.imshow(cm, cmap="Blues", vmin=0, vmax=max(1, cm.max()))
        ax.set_xticks([0, 1])
        ax.set_yticks([0, 1])
        ax.set_xticklabels(["Unsafe", "Safe"])
        ax.set_yticklabels(["Unsafe", "Safe"])
        ax.set_xlabel(f"Predicted ({model_name})")
        if idx % 3 == 0:
            ax.set_ylabel("Actual")

        thresh = cm.max() * 0.55
        for r in range(2):
            for c in range(2):
                val = cm[r, c]
                ax.text(
                    c,
                    r,
                    f"{val}",
                    ha="center",
                    va="center",
                    fontsize=8,
                    fontweight="bold",
                    color="white" if val > thresh else "#0F172A",
                )

    fig.tight_layout(w_pad=1.2, h_pad=1.2)
    return _save_fig(fig, Path(out_dir), "confusion_matrices")


def importance_bar(
    importance_df: pd.DataFrame,
    out_dir: str | Path,
) -> list[Path]:
    """Plot single-column horizontal bar chart of permutation importance (descending)."""
    _apply_ieee_style()
    ordered = importance_df.sort_values("mean", ascending=True, ignore_index=True)

    fig, ax = plt.subplots(figsize=(SINGLE_COL_IN, 2.8))
    y_pos = np.arange(len(ordered))
    xerr = ordered["std"].to_numpy(dtype=float) if "std" in ordered.columns else None

    ax.barh(
        y_pos,
        ordered["mean"].to_numpy(dtype=float),
        xerr=xerr,
        color=SAFE_COLOR,
        ecolor="#475569",
        capsize=1.8,
        height=0.68,
        linewidth=0.5,
    )
    ax.set_yticks(y_pos)
    ax.set_yticklabels(ordered["feature"].astype(str).tolist())
    ax.set_xlabel("Drop in F1-score when feature is permuted")
    ax.grid(True, axis="x", linestyle=":", alpha=0.5)
    ax.set_axisbelow(True)

    return _save_fig(fig, Path(out_dir), "feature_importance")


def class_balance_and_eda(
    df: pd.DataFrame,
    out_dir: str | Path,
) -> list[Path]:
    """Plot a 2x3 double-column EDA panel coloured by Safety_Label (Safe vs Unsafe)."""
    _apply_ieee_style()
    fig, axes = plt.subplots(2, 3, figsize=(DOUBLE_COL_IN, 4.2))
    axes_flat = axes.ravel()

    safe_df = df[df["Safety_Label"] == 1]
    unsafe_df = df[df["Safety_Label"] == 0]

    continuous_specs = [
        ("Rainfall_mm", "Rainfall (mm)"),
        ("Temperature_C", "Temperature (°C)"),
        ("Humidity_percent", "Humidity (%)"),
        ("Crime_Rate", "Crime rate (per 100k)"),
        ("Tourist_Density", "Tourist density (index)"),
    ]

    for idx, (col, xlabel) in enumerate(continuous_specs):
        ax = axes_flat[idx]
        lo = float(df[col].min())
        hi = float(df[col].max())
        bins = np.linspace(lo, hi, 25)
        ax.hist(
            safe_df[col],
            bins=bins,
            alpha=0.65,
            color=SAFE_COLOR,
            label="Safe (1)",
            edgecolor="none",
        )
        ax.hist(
            unsafe_df[col],
            bins=bins,
            alpha=0.65,
            color=UNSAFE_COLOR,
            label="Unsafe (0)",
            edgecolor="none",
        )
        ax.set_xlabel(xlabel)
        ax.set_ylabel("Records")
        ax.grid(True, axis="y", linestyle=":", alpha=0.4)
        if idx == 0:
            ax.legend(frameon=True, framealpha=0.9, edgecolor="#CBD5E1")

    # 6th panel: Landslide_Risk discrete counts (0, 1, 2)
    ax_ls = axes_flat[5]
    levels = [0, 1, 2]
    x = np.arange(len(levels))
    width = 0.36
    safe_counts = [int((safe_df["Landslide_Risk"] == lv).sum()) for lv in levels]
    unsafe_counts = [int((unsafe_df["Landslide_Risk"] == lv).sum()) for lv in levels]

    ax_ls.bar(x - width / 2, safe_counts, width=width, color=SAFE_COLOR, label="Safe (1)")
    ax_ls.bar(x + width / 2, unsafe_counts, width=width, color=UNSAFE_COLOR, label="Unsafe (0)")
    ax_ls.set_xticks(x)
    ax_ls.set_xticklabels(["0 (Low)", "1 (Med)", "2 (High)"])
    ax_ls.set_xlabel("Landslide risk (ordinal)")
    ax_ls.set_ylabel("Records")
    ax_ls.grid(True, axis="y", linestyle=":", alpha=0.4)

    fig.tight_layout(w_pad=1.0, h_pad=1.1)
    return _save_fig(fig, Path(out_dir), "eda_distributions")


def monthly_rainfall(
    df: pd.DataFrame,
    out_dir: str | Path,
) -> list[Path]:
    """Plot single-column mean monthly rainfall bar chart."""
    _apply_ieee_style()
    monthly = df.groupby("Month", sort=True)["Rainfall_mm"].mean()
    month_labels = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

    fig, ax = plt.subplots(figsize=(SINGLE_COL_IN, 2.3))
    months = monthly.index.to_numpy(dtype=int)
    ax.bar(months, monthly.to_numpy(dtype=float), color=SAFE_COLOR, width=0.72)
    ax.set_xticks(range(1, 13))
    ax.set_xticklabels(month_labels, rotation=45, ha="right")
    ax.set_xlabel("Month")
    ax.set_ylabel("Mean rainfall (mm)")
    ax.grid(True, axis="y", linestyle=":", alpha=0.5)
    ax.set_axisbelow(True)

    return _save_fig(fig, Path(out_dir), "monthly_rainfall")


def score_distribution(
    df: pd.DataFrame,
    out_dir: str | Path,
) -> list[Path]:
    """Plot single-column histogram of the rule-based risk score with median cutoff."""
    _apply_ieee_style()
    scores = risk_score(df)
    cutoff = threshold(scores, quantile=0.5)

    fig, ax = plt.subplots(figsize=(SINGLE_COL_IN, 2.3))
    bins = np.linspace(float(scores.min()), float(scores.max()), 36)
    ax.hist(scores[scores <= cutoff], bins=bins, color=SAFE_COLOR, alpha=0.8, label="Safe (≤ median)")
    ax.hist(scores[scores > cutoff], bins=bins, color=UNSAFE_COLOR, alpha=0.8, label="Unsafe (> median)")
    ax.axvline(cutoff, color="#0F172A", linestyle="--", linewidth=1.0, label=f"Median = {cutoff:.4f}")
    ax.set_xlabel("Composite rule-based risk score (0–1)")
    ax.set_ylabel("Records")
    ax.grid(True, axis="y", linestyle=":", alpha=0.5)
    ax.legend(frameon=True, framealpha=0.92, edgecolor="#CBD5E1")

    return _save_fig(fig, Path(out_dir), "score_distribution")