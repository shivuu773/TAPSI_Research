"""Fetch daily weather from NASA POWER and aggregate to monthly climate records."""

from __future__ import annotations

import calendar
import json
import time
from pathlib import Path
from typing import Any
from urllib.parse import urlencode
from urllib.request import Request, urlopen

import numpy as np
import pandas as pd

NASA_POWER_URL = "https://power.larc.nasa.gov/api/temporal/daily/point"
PARAMETERS = "PRECTOTCORR,T2M,T2M_MAX,T2M_MIN,RH2M"
COMMUNITY = "AG"
MIN_COVERAGE = 0.80


def _fetch_point_json(lat: float, lon: float, start_year: int, end_year: int) -> dict[str, Any]:
    """Call NASA POWER daily point API for a single coordinate."""
    params = {
        "parameters": PARAMETERS,
        "community": COMMUNITY,
        "longitude": f"{lon:.5f}",
        "latitude": f"{lat:.5f}",
        "start": f"{start_year}0101",
        "end": f"{end_year}1231",
        "format": "JSON",
    }
    url = f"{NASA_POWER_URL}?{urlencode(params)}"
    req = Request(url, headers={"User-Agent": "TAPSI-NASA-POWER/1.0"})
    with urlopen(req, timeout=45.0) as resp:
        return json.loads(resp.read().decode("utf-8"))


def fetch_or_load_place(
    loc_id: str,
    lat: float,
    lon: float,
    years: list[int],
    cache_dir: Path,
    sleep_sec: float = 0.5,
) -> dict[str, Any]:
    """Return cached NASA POWER JSON for a place, fetching from the API if missing."""
    cache_dir.mkdir(parents=True, exist_ok=True)
    cache_file = cache_dir / f"{loc_id}.json"
    if cache_file.exists():
        return json.loads(cache_file.read_text(encoding="utf-8"))

    payload = _fetch_point_json(lat, lon, min(years), max(years))
    cache_file.write_text(json.dumps(payload), encoding="utf-8")
    time.sleep(sleep_sec)
    return payload


def aggregate_daily_to_monthly(
    payload: dict[str, Any],
    years: list[int],
) -> pd.DataFrame:
    """Aggregate NASA POWER daily JSON to monthly Rainfall_mm, Temperature_C, Humidity_percent.

    Rules:
    - -999 (values <= -990) are treated as missing (NaN).
    - Rainfall_mm: mean of observed daily PRECTOTCORR * days_in_month, kept only if >= 80% observed.
      Rainfall is NEVER interpolated.
    - Temperature_C (T2M) and Humidity_percent (RH2M): gaps of at most 3 days interpolated,
      monthly mean kept only if >= 80% daily coverage.
    """
    params = payload.get("properties", {}).get("parameter", {})
    prec = params.get("PRECTOTCORR", {})
    t2m = params.get("T2M", {})
    rh2m = params.get("RH2M", {})

    dates = sorted(set(prec.keys()) | set(t2m.keys()) | set(rh2m.keys()))
    if not dates:
        return pd.DataFrame(columns=["Year", "Month", "Rainfall_mm", "Temperature_C", "Humidity_percent"])

    daily = pd.DataFrame(
        {
            "date": pd.to_datetime(dates, format="%Y%m%d", errors="coerce"),
            "PRECTOTCORR": [prec.get(d, np.nan) for d in dates],
            "T2M": [t2m.get(d, np.nan) for d in dates],
            "RH2M": [rh2m.get(d, np.nan) for d in dates],
        }
    ).dropna(subset=["date"])

    for col in ("PRECTOTCORR", "T2M", "RH2M"):
        daily[col] = pd.to_numeric(daily[col], errors="coerce")
        daily.loc[daily[col] <= -990.0, col] = np.nan

    daily = daily.sort_values("date").reset_index(drop=True)
    # Interpolate gaps of at most 3 days for temperature and humidity only; NEVER rainfall
    daily["T2M_interp"] = daily["T2M"].interpolate(method="linear", limit=3, limit_area="inside")
    daily["RH2M_interp"] = daily["RH2M"].interpolate(method="linear", limit=3, limit_area="inside")

    daily["Year"] = daily["date"].dt.year
    daily["Month"] = daily["date"].dt.month
    daily = daily[daily["Year"].isin(years)]

    rows: list[dict[str, Any]] = []
    for (yr, mo), grp in daily.groupby(["Year", "Month"], sort=True):
        days_in_month = calendar.monthrange(int(yr), int(mo))[1]

        rain_obs = grp["PRECTOTCORR"].dropna()
        rain_val = (
            float(rain_obs.mean() * days_in_month)
            if (len(rain_obs) / days_in_month) >= MIN_COVERAGE
            else np.nan
        )

        t_obs = grp["T2M_interp"].dropna()
        t_val = (
            float(t_obs.mean())
            if (len(t_obs) / days_in_month) >= MIN_COVERAGE
            else np.nan
        )

        h_obs = grp["RH2M_interp"].dropna()
        h_val = (
            float(h_obs.mean())
            if (len(h_obs) / days_in_month) >= MIN_COVERAGE
            else np.nan
        )

        rows.append(
            {
                "Year": int(yr),
                "Month": int(mo),
                "Rainfall_mm": rain_val,
                "Temperature_C": t_val,
                "Humidity_percent": h_val,
            }
        )

    return pd.DataFrame(rows)


def build_climate_table(
    places_df: pd.DataFrame,
    years: list[int],
    cache_dir: str | Path,
) -> pd.DataFrame:
    """Fetch/load NASA POWER data for all geocoded places and return monthly climate table."""
    cdir = Path(cache_dir)
    frames: list[pd.DataFrame] = []

    valid_places = places_df.dropna(subset=["Latitude", "Longitude"])
    for row in valid_places.itertuples(index=False):
        loc_id = str(row.Location_ID)
        payload = fetch_or_load_place(
            loc_id=loc_id,
            lat=float(row.Latitude),
            lon=float(row.Longitude),
            years=years,
            cache_dir=cdir,
        )
        monthly = aggregate_daily_to_monthly(payload, years=years)
        monthly["Location_ID"] = loc_id
        frames.append(monthly)

    if not frames:
        return pd.DataFrame(
            columns=["Location_ID", "Year", "Month", "Rainfall_mm", "Temperature_C", "Humidity_percent"]
        )
    return pd.concat(frames, ignore_index=True)