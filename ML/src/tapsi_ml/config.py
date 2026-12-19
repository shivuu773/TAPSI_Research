"""Configuration loader and path resolver for the TAPSI ML package."""

from __future__ import annotations

from copy import deepcopy
from pathlib import Path
from typing import Any

import yaml

ROOT: Path = Path(__file__).resolve().parents[2]

DEFAULTS: dict[str, Any] = {
    "label": {
        "weights": {
            "environment": 0.5,
            "crime": 0.375,
            "landslide": 0.125,
        },
        "environment_weights": {
            "rainfall": 0.6,
            "humidity": 0.2,
            "temperature_deviation": 0.2,
        },
        "unsafe_quantile": 0.5,
    },
    "training": {
        "test_size": 0.2,
        "random_state": 42,
        "permutation_repeats": 20,
        "seeds": [42, 0, 1, 2, 3],
    },
    "paths": {
        "dataset": "data/processed/TAPSI_final_dataset.csv",
        "seed": "data/external/seed_locations.csv",
        "overrides": "data/external/location_overrides.csv",
        "artifacts": "artifacts",
        "app_data_dirs": ["../Backend/data", "../Frontend/public/data"],
    },
}


def _deep_merge(base: dict[str, Any], override: dict[str, Any]) -> dict[str, Any]:
    """Recursively merge override values into a copy of base."""
    merged = deepcopy(base)
    for key, value in override.items():
        if isinstance(value, dict) and isinstance(merged.get(key), dict):
            merged[key] = _deep_merge(merged[key], value)
        else:
            merged[key] = deepcopy(value)
    return merged


def resolve(path: str | Path) -> Path:
    """Resolve a path relative to the ML project root."""
    candidate = Path(path)
    if candidate.is_absolute():
        return candidate.resolve()
    return (ROOT / candidate).resolve()


def load_config(path: str | Path | None = None) -> dict[str, Any]:
    """Load YAML configuration merged over DEFAULTS."""
    cfg_path = resolve(path) if path is not None else ROOT / "configs" / "config.yaml"
    if not cfg_path.exists():
        return deepcopy(DEFAULTS)
    with cfg_path.open("r", encoding="utf-8") as handle:
        loaded = yaml.safe_load(handle) or {}
    if not isinstance(loaded, dict):
        raise ValueError(f"Expected a mapping in config file: {cfg_path}")
    return _deep_merge(DEFAULTS, loaded)