"""Geocode TAPSI seed locations using Nominatim (primary) and Photon (fallback) with JSON caching."""

from __future__ import annotations

import json
import os
import time
from pathlib import Path
from typing import Any
from urllib.parse import urlencode
from urllib.request import Request, urlopen

import pandas as pd

NOMINATIM_URL = "https://nominatim.openstreetmap.org/search"
PHOTON_URL = "https://photon.komoot.io/api/"
INDIA_BBOX = "68,6,98,37"


def _default_user_agent() -> str:
    """Return User-Agent from TAPSI_UA env var or a polite default."""
    return os.environ.get("TAPSI_UA", "TAPSI-Research-Geocoder/1.0 (contact: local)")


def _http_get_json(url: str, params: dict[str, Any], user_agent: str, timeout: float = 20.0) -> Any:
    """Perform a simple GET request and decode JSON."""
    full_url = f"{url}?{urlencode(params)}"
    req = Request(full_url, headers={"User-Agent": user_agent, "Accept": "application/json"})
    with urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def _query_nominatim(query: str, user_agent: str) -> tuple[float, float] | None:
    """Query Nominatim restricted to India."""
    try:
        data = _http_get_json(
            NOMINATIM_URL,
            {"q": query, "format": "json", "limit": 1, "countrycodes": "in"},
            user_agent=user_agent,
        )
        if isinstance(data, list) and data:
            return float(data[0]["lat"]), float(data[0]["lon"])
    except Exception:
        return None
    return None


def _query_photon(query: str, user_agent: str) -> tuple[float, float] | None:
    """Query Photon restricted to India's bounding box."""
    try:
        data = _http_get_json(
            PHOTON_URL,
            {"q": query, "limit": 1, "bbox": INDIA_BBOX},
            user_agent=user_agent,
        )
        features = data.get("features", []) if isinstance(data, dict) else []
        if features:
            lon, lat = features[0]["geometry"]["coordinates"]
            return float(lat), float(lon)
    except Exception:
        return None
    return None


def load_cache(cache_path: Path) -> dict[str, dict[str, Any]]:
    """Load geocode cache from disk if it exists."""
    if cache_path.exists():
        return json.loads(cache_path.read_text(encoding="utf-8"))
    return {}


def save_cache(cache_path: Path, cache: dict[str, dict[str, Any]]) -> None:
    """Persist geocode cache to disk."""
    cache_path.parent.mkdir(parents=True, exist_ok=True)
    cache_path.write_text(json.dumps(cache, ensure_ascii=False, indent=2), encoding="utf-8")


def geocode_seed(
    seed_path: str | Path,
    cache_path: str | Path,
    sleep_sec: float = 1.1,
) -> pd.DataFrame:
    """Geocode all rows in seed_locations.csv and return a DataFrame with coordinates.

    Failed lookups are NOT cached. Prints how many places were resolved at city level only.
    """
    seed = pd.read_csv(seed_path)
    cache_file = Path(cache_path)
    cache = load_cache(cache_file)
    user_agent = _default_user_agent()

    lat_list: list[float | None] = []
    lon_list: list[float | None] = []
    level_list: list[str | None] = []

    for row in seed.itertuples(index=False):
        loc_id = str(row.Location_ID)
        location = str(row.Location).strip()
        city = str(row.City).strip()
        state = str(row.State).strip()

        if loc_id in cache:
            entry = cache[loc_id]
            lat_list.append(float(entry["latitude"]))
            lon_list.append(float(entry["longitude"]))
            level_list.append(str(entry["geocode_level"]))
            continue

        queries = [
            (f"{location}, {city}, {state}, India", "place"),
            (f"{location}, {state}, India", "place"),
            (f"{city}, {state}, India", "city"),
        ]

        found: tuple[float, float, str] | None = None
        for q, level in queries:
            coords = _query_nominatim(q, user_agent)
            time.sleep(sleep_sec)
            if coords is None:
                coords = _query_photon(q, user_agent)
                time.sleep(0.3)
            if coords is not None:
                found = (coords[0], coords[1], level)
                break

        if found is not None:
            lat, lon, level = found
            cache[loc_id] = {
                "location": location,
                "latitude": lat,
                "longitude": lon,
                "geocode_level": level,
            }
            save_cache(cache_file, cache)
            lat_list.append(lat)
            lon_list.append(lon)
            level_list.append(level)
        else:
            # Failed lookups are intentionally NOT cached
            lat_list.append(None)
            lon_list.append(None)
            level_list.append(None)

    out = seed.copy()
    out["Latitude"] = lat_list
    out["Longitude"] = lon_list
    out["geocode_level"] = level_list

    city_only = int((out["geocode_level"] == "city").sum())
    unresolved = int(out["Latitude"].isna().sum())
    print(
        f"Geocoded {len(out) - unresolved}/{len(out)} places "
        f"({city_only} at city level only, {unresolved} unresolved)."
    )
    return out