import { API_URL, DATA_MODE, DISCLAIMER } from '../config';
import { labelFor } from '../lib/risk';
import type {
  Detail,
  Importance,
  Inputs,
  Label,
  Location,
  Meta,
  Point,
  YearChoice,
} from '../types';

export interface DataSource {
  locations(): Promise<Location[]>;
  points(month: number, year: YearChoice): Promise<Point[]>;
  detail(id: string, month: number, year: YearChoice): Promise<Detail>;
  importance(): Promise<Importance[]>;
  meta(): Promise<Meta>;
}

export class ApiError extends Error {
  status: number;
  code: string;
  extra: Record<string, unknown>;

  constructor(
    status: number,
    code: string,
    message: string,
    extra: Record<string, unknown> = {}
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

export async function parseApiError(response: Response): Promise<ApiError> {
  let code = `http_${response.status}`;
  let message = `Request failed (HTTP ${response.status})`;
  const extra: Record<string, unknown> = {};

  try {
    const body = (await response.json()) as {
      error?: {
        code?: string;
        message?: string;
        [key: string]: unknown;
      };
    };

    if (body?.error) {
      if (typeof body.error.code === 'string') {
        code = body.error.code;
      }
      if (typeof body.error.message === 'string') {
        message = body.error.message;
      }
      for (const [key, value] of Object.entries(body.error)) {
        if (key !== 'code' && key !== 'message') {
          extra[key] = value;
        }
      }
    }
  } catch {
    // Response was not JSON; keep default code and message.
  }

  return new ApiError(response.status, code, message, extra);
}

async function apiGetJson<T>(path: string): Promise<T> {
  const base = API_URL.replace(/\/+$/, '');
  const response = await fetch(`${base}${path}`);
  if (!response.ok) {
    throw await parseApiError(response);
  }
  return (await response.json()) as T;
}

interface ApiMapPoint {
  location_id: string;
  latitude: number;
  longitude: number;
  risk_score: number;
  label: Label;
}

interface ApiDetailResponse {
  location_id: string;
  month: number;
  year: number | null;
  risk_score: number;
  label: Label;
  threshold: number;
  inputs: Inputs;
  disclaimer: string;
}

const apiSource: DataSource = {
  async locations(): Promise<Location[]> {
    return apiGetJson<Location[]>('/api/locations');
  },

  async points(month: number, year: YearChoice): Promise<Point[]> {
    const params = new URLSearchParams({ month: String(month) });
    if (year !== null) {
      params.set('year', String(year));
    }
    const rows = await apiGetJson<ApiMapPoint[]>(
      `/api/risk/map?${params.toString()}`
    );
    return rows.map((row) => ({
      location_id: row.location_id,
      latitude: row.latitude,
      longitude: row.longitude,
      score: row.risk_score,
      label: row.label,
    }));
  },

  async detail(id: string, month: number, year: YearChoice): Promise<Detail> {
    const params = new URLSearchParams({
      location_id: id,
      month: String(month),
    });
    if (year !== null) {
      params.set('year', String(year));
    }
    const data = await apiGetJson<ApiDetailResponse>(
      `/api/risk?${params.toString()}`
    );
    return {
      location_id: data.location_id,
      score: data.risk_score,
      label: data.label,
      inputs: data.inputs,
      disclaimer: data.disclaimer || DISCLAIMER,
    };
  },

  async importance(): Promise<Importance[]> {
    return apiGetJson<Importance[]>('/api/explain/importance');
  },

  async meta(): Promise<Meta> {
    return apiGetJson<Meta>('/api/meta');
  },
};

interface MonthlyRow {
  id: string;
  y: number;
  m: number;
  s: number;
  r: number;
  t: number;
  h: number;
  l: number;
  c: number;
  d: number;
}

interface DemoCache {
  locations: Location[];
  locationById: Map<string, Location>;
  rowsByMonth: Map<number, MonthlyRow[]>;
  meta: Meta;
  importance: Importance[];
}

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to fetch ${url} (HTTP ${response.status})`);
  }
  return (await response.json()) as T;
}

let demoCachePromise: Promise<DemoCache> | null = null;

function loadDemoData(): Promise<DemoCache> {
  if (!demoCachePromise) {
    demoCachePromise = Promise.all([
      fetchJson<Location[]>('/data/locations.json'),
      fetchJson<MonthlyRow[]>('/data/risk_monthly.json'),
      fetchJson<Meta>('/data/meta.json'),
      fetchJson<Importance[]>('/data/importance.json'),
    ]).then(([locations, rows, meta, importance]) => {
      const locationById = new Map<string, Location>();
      for (const loc of locations) {
        locationById.set(loc.location_id, loc);
      }

      const rowsByMonth = new Map<number, MonthlyRow[]>();
      for (const row of rows) {
        let bucket = rowsByMonth.get(row.m);
        if (!bucket) {
          bucket = [];
          rowsByMonth.set(row.m, bucket);
        }
        bucket.push(row);
      }

      return {
        locations,
        locationById,
        rowsByMonth,
        meta,
        importance,
      };
    });
  }
  return demoCachePromise;
}

const demoSource: DataSource = {
  async locations(): Promise<Location[]> {
    const cache = await loadDemoData();
    return cache.locations;
  },

  async points(month: number, year: YearChoice): Promise<Point[]> {
    const cache = await loadDemoData();
    const monthRows = cache.rowsByMonth.get(month) ?? [];

    const sums = new Map<string, { total: number; count: number }>();
    for (const row of monthRows) {
      if (year !== null && row.y !== year) {
        continue;
      }
      const existing = sums.get(row.id);
      if (existing) {
        existing.total += row.s;
        existing.count += 1;
      } else {
        sums.set(row.id, { total: row.s, count: 1 });
      }
    }

    const result: Point[] = [];
    for (const [id, agg] of sums.entries()) {
      const loc = cache.locationById.get(id);
      if (!loc || agg.count === 0) {
        continue;
      }
      const score = agg.total / agg.count;
      result.push({
        location_id: id,
        latitude: loc.latitude,
        longitude: loc.longitude,
        score,
        label: labelFor(score, cache.meta.threshold),
      });
    }

    return result;
  },

  async detail(id: string, month: number, year: YearChoice): Promise<Detail> {
    const cache = await loadDemoData();
    const monthRows = cache.rowsByMonth.get(month) ?? [];

    const matching = monthRows.filter(
      (row) => row.id === id && (year === null || row.y === year)
    );

    if (matching.length === 0) {
      const yearLabel = year === null ? 'all years' : String(year);
      throw new Error(
        `No data found for location ${id} in month ${month} (${yearLabel}).`
      );
    }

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
    const score = s / n;

    return {
      location_id: id,
      score,
      label: labelFor(score, cache.meta.threshold),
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
  },

  async importance(): Promise<Importance[]> {
    const cache = await loadDemoData();
    return cache.importance;
  },

  async meta(): Promise<Meta> {
    const cache = await loadDemoData();
    return cache.meta;
  },
};

export const source: DataSource = DATA_MODE === 'api' ? apiSource : demoSource;