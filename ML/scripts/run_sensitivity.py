"""Verify exact label reproduction and write the sensitivity table to artifacts/."""

from __future__ import annotations

import _bootstrap  # noqa: F401

import pandas as pd

from tapsi_ml.analysis.sensitivity import check_reproduction, sensitivity_table
from tapsi_ml.config import load_config, resolve


def main() -> None:
    """Run reproduction check and sensitivity analysis on the configured dataset."""
    cfg = load_config()
    dataset_path = resolve(cfg["paths"]["dataset"])
    artifacts_dir = resolve(cfg["paths"]["artifacts"])
    artifacts_dir.mkdir(parents=True, exist_ok=True)

    df = pd.read_csv(dataset_path)

    repro = check_reproduction(df)
    status = "EXACT" if repro["exact"] else "NOT exact"
    print(f"reproduction: agreement {repro['agreement']:.6f} ({repro['variant']}) -> {status}")

    table = sensitivity_table(df)
    print(table.to_string(index=False, float_format=lambda x: f"{x:.4f}"))

    csv_path = artifacts_dir / "sensitivity_table.csv"
    tex_path = artifacts_dir / "sensitivity_table.tex"
    table.to_csv(csv_path, index=False)
    tex_path.write_text(
        table.to_latex(index=False, float_format="%.4f"),
        encoding="utf-8",
    )
    print(f"saved: {csv_path} and {tex_path}")


if __name__ == "__main__":
    main()