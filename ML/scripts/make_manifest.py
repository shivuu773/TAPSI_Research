"""Generate artifacts/data_manifest.json with hashes, shapes, and columns for TAPSI data files."""

from __future__ import annotations

import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import _bootstrap  # noqa: F401
import pandas as pd

from tapsi_ml.config import load_config, resolve


def _sha256(path: Path) -> str:
    """Compute SHA-256 hex digest of a file."""
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def _inspect_csv(path: Path, role: str) -> dict[str, Any]:
    """Return metadata dictionary for a CSV file."""
    df = pd.read_csv(path)
    return {
        "role": role,
        "file_name": path.name,
        "path": str(path),
        "size_bytes": path.stat().st_size,
        "sha256": _sha256(path),
        "rows": int(df.shape[0]),
        "columns": int(df.shape[1]),
        "column_names": list(df.columns),
    }


def main() -> None:
    """Inspect available data files, write artifacts/data_manifest.json, and print a summary table."""
    cfg = load_config()
    paths = cfg["paths"]
    artifacts_dir = resolve(paths["artifacts"])
    artifacts_dir.mkdir(parents=True, exist_ok=True)

    candidates: list[tuple[str, Path]] = [
        ("dataset", resolve(paths["dataset"])),
        ("seed", resolve(paths["seed"])),
        ("overrides", resolve(paths["overrides"])),
        ("state_panel", resolve(paths.get("state_panel", "data/external/state_panel_2020_2022.csv"))),
        (
            "disaster_losses",
            resolve(paths.get("disaster_state", "data/external/disaster_state_static_2014_2019.csv")),
        ),
    ]

    entries: list[dict[str, Any]] = []
    missing: list[str] = []

    for role, path in candidates:
        if path.exists():
            entries.append(_inspect_csv(path, role))
        else:
            missing.append(f"{role} ({path.name})")

    manifest = {
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
        "files": entries,
        "missing_optional_files": missing,
    }

    out_path = artifacts_dir / "data_manifest.json"
    out_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")

    # Print readable table
    header = f"{'Role':<16} {'File':<36} {'Rows':>8} {'Cols':>5} {'Bytes':>10}  {'SHA-256 (first 16)'}"
    print(header)
    print("-" * len(header))
    for e in entries:
        print(
            f"{e['role']:<16} {e['file_name']:<36} {e['rows']:>8} {e['columns']:>5} "
            f"{e['size_bytes']:>10}  {e['sha256'][:16]}..."
        )
    if missing:
        print("\nSkipped (not present):", ", ".join(missing))
    print(f"\nSaved manifest: {out_path}")


if __name__ == "__main__":
    main()