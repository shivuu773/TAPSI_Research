"""Add ML/src to sys.path so scripts can import tapsi_ml directly."""

from __future__ import annotations

import sys
from pathlib import Path

ROOT: Path = Path(__file__).resolve().parents[1]
SRC_DIR: str = str(ROOT / "src")

if SRC_DIR not in sys.path:
    sys.path.insert(0, SRC_DIR)