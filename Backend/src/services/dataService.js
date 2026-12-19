import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config.js';

export const DISCLAIMER =
  'Rule-based risk score for research use; not a prediction of real safety incidents.';

function readJsonFile(filePath, filename) {
  let raw;
  try {
    raw = fs.readFileSync(filePath, 'utf8');
  } catch (err) {
    throw new Error(
      `Missing data file ${filename} at ${filePath} (${err.message}). Create it with the ML module: python scripts/export_app_data.py`
    );
  }
  try {
    return JSON.parse(raw);
  } catch (err) {
    throw new Error(
      `Invalid JSON in ${filename} at ${filePath} (${err.message}). Create it with the ML module: python scripts/export_app_data.py`
    );
  }
}

export class DataService {
  constructor(dataDir = config.DATA_DIR) {
    const dir = path.resolve(dataDir);

    const locations = readJsonFile(
      path.join(dir, 'locations.json'),
      'locations.json'
    );
    const riskMonthly = readJsonFile(
      path.join(dir, 'risk_monthly.json'),
      'risk_monthly.json'
    );
    const meta = readJsonFile(path.join(dir, 'meta.json'), 'meta.json');
    const importance = readJsonFile(
      path.join(dir, 'importance.json'),
      'importance.json'
    );

    this.locations = Array.isArray(locations) ? locations : [];
    this.meta = meta;
    this.importance = Array.isArray(importance) ? importance : [];

    this.byId = new Map();
    for (const loc of this.locations) {
      this.byId.set(loc.location_id, loc);
    }

    this.byMonth = new Map();
    for (const row of Array.isArray(riskMonthly) ? riskMonthly : []) {
      let bucket = this.byMonth.get(row.m);
      if (!bucket) {
        bucket = [];
        this.byMonth.set(row.m, bucket);
      }
      bucket.push(row);
    }
  }

  listLocations({ state, place_type } = {}) {
    return this.locations.filter((loc) => {
      if (state && loc.state !== state) return false;
      if (place_type && loc.place_type !== place_type) return false;
      return true;
    });
  }

  getLocation(id) {
    return this.byId.get(id) ?? null;
  }

  label(score) {
    return score > this.meta.threshold ? 'Unsafe' : 'Safe';
  }

  riskMap(month, year = null) {
    const rows = this.byMonth.get(month) ?? [];
    const grouped = new Map();

    for (const row of rows) {
      if (year !== null && year !== undefined && row.y !== year) continue;
      let agg = grouped.get(row.id);
      if (!agg) {
        agg = { sum: 0, count: 0 };
        grouped.set(row.id, agg);
      }
      agg.sum += row.s;
      agg.count += 1;
    }

    const out = [];
    for (const [locationId, agg] of grouped.entries()) {
      if (agg.count === 0) continue;
      const loc = this.byId.get(locationId);
      if (!loc) continue;
      const riskScore = agg.sum / agg.count;
      out.push({
        location_id: locationId,
        latitude: loc.latitude,
        longitude: loc.longitude,
        risk_score: riskScore,
        label: this.label(riskScore),
      });
    }

    return out;
  }

  riskDetail(id, month, year = null) {
    if (!this.byId.has(id)) return null;
    const rows = this.byMonth.get(month) ?? [];
    const matching = rows.filter(
      (row) =>
        row.id === id &&
        (year === null || year === undefined || row.y === year)
    );

    if (matching.length === 0) return null;

    let s = 0;
    let r = 0;
    let t = 0;
    let h = 0;
    let l = 0;
    let c = 0;
    let d = 0;

    for (const row of matching) {
      s += row.s;
      r += row.r;
      t += row.t;
      h += row.h;
      l += row.l;
      c += row.c;
      d += row.d;
    }

    const n = matching.length;
    const riskScore = s / n;

    return {
      location_id: id,
      month,
      year: year ?? null,
      risk_score: riskScore,
      label: this.label(riskScore),
      threshold: this.meta.threshold,
      inputs: {
        rainfall_mm: r / n,
        temperature_c: t / n,
        humidity_percent: h / n,
        landslide_risk: l / n,
        crime_rate: c / n,
        tourist_density: d / n,
      },
      disclaimer: DISCLAIMER,
    };
  }
}