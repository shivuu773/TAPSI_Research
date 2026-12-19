import { useContext, useEffect, useMemo, useState } from 'react';
import { source } from '../api/client';
import Disclaimer from '../components/Disclaimer';
import LocationCard from '../components/LocationCard';
import { MONTHS } from '../config';
import { CompareContext } from '../context/compareContextObject';
import { fmt } from '../lib/format';
import type { Detail, Inputs, Location, Meta, YearChoice } from '../types';

const INPUT_META: { key: keyof Inputs; label: string; digits: number }[] = [
  { key: 'rainfall_mm', label: 'Rainfall (mm)', digits: 1 },
  { key: 'temperature_c', label: 'Temperature (°C)', digits: 1 },
  { key: 'humidity_percent', label: 'Humidity (%)', digits: 1 },
  { key: 'landslide_risk', label: 'Landslide class (0-2)', digits: 2 },
  { key: 'crime_rate', label: 'Crime rate per 100,000', digits: 1 },
  { key: 'tourist_density', label: 'Tourist density', digits: 1 },
];

export default function Compare() {
  const compare = useContext(CompareContext);
  const selectedIds = compare?.ids ?? [];
  const leftId = selectedIds[0] ?? '';
  const rightId = selectedIds[1] ?? '';

  const [locations, setLocations] = useState<Location[]>([]);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [month, setMonth] = useState<number>(7);
  const [year, setYear] = useState<YearChoice>(null);

  const [leftDetail, setLeftDetail] = useState<Detail | null>(null);
  const [leftLoading, setLeftLoading] = useState<boolean>(false);
  const [leftError, setLeftError] = useState<string | null>(null);

  const [rightDetail, setRightDetail] = useState<Detail | null>(null);
  const [rightLoading, setRightLoading] = useState<boolean>(false);
  const [rightError, setRightError] = useState<string | null>(null);

  const [pageError, setPageError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([source.locations(), source.meta()])
      .then(([locs, metaData]) => {
        if (cancelled) return;
        setLocations(locs);
        setMeta(metaData);
        setPageError(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setPageError(
          err instanceof Error
            ? `Unable to load locations: ${err.message}`
            : 'Unable to load locations.'
        );
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!leftId) {
      setLeftDetail(null);
      setLeftLoading(false);
      setLeftError(null);
      return;
    }

    let cancelled = false;
    setLeftLoading(true);
    setLeftError(null);

    source
      .detail(leftId, month, year)
      .then((d) => {
        if (cancelled) return;
        setLeftDetail(d);
        setLeftLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setLeftDetail(null);
        setLeftError(
          err instanceof Error ? err.message : 'Unable to load details.'
        );
        setLeftLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [leftId, month, year]);

  useEffect(() => {
    if (!rightId) {
      setRightDetail(null);
      setRightLoading(false);
      setRightError(null);
      return;
    }

    let cancelled = false;
    setRightLoading(true);
    setRightError(null);

    source
      .detail(rightId, month, year)
      .then((d) => {
        if (cancelled) return;
        setRightDetail(d);
        setRightLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setRightDetail(null);
        setRightError(
          err instanceof Error ? err.message : 'Unable to load details.'
        );
        setRightLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [rightId, month, year]);

  const sortedLocations = useMemo(
    () => [...locations].sort((a, b) => a.name.localeCompare(b.name)),
    [locations]
  );

  const locationById = useMemo(() => {
    const map = new Map<string, Location>();
    for (const loc of locations) {
      map.set(loc.location_id, loc);
    }
    return map;
  }, [locations]);

  const leftLocation = leftId ? locationById.get(leftId) ?? null : null;
  const rightLocation = rightId ? locationById.get(rightId) ?? null : null;

  const largestDiff = useMemo(() => {
    if (!leftDetail || !rightDetail) return null;

    let best: {
      label: string;
      leftVal: string;
      rightVal: string;
      relDiff: number;
    } | null = null;

    for (const item of INPUT_META) {
      const a = leftDetail.inputs[item.key];
      const b = rightDetail.inputs[item.key];
      if (!Number.isFinite(a) || !Number.isFinite(b)) continue;

      const denom = Math.max(Math.abs(a), Math.abs(b), 1e-9);
      const relDiff = Math.abs(a - b) / denom;

      if (!best || relDiff > best.relDiff) {
        best = {
          label: item.label,
          leftVal: fmt(a, item.digits),
          rightVal: fmt(b, item.digits),
          relDiff,
        };
      }
    }

    return best;
  }, [leftDetail, rightDetail]);

  const selectClass =
    'mt-1 block min-h-[44px] w-full rounded-lg border border-[#DDE4EC] bg-white px-3 py-2 text-sm text-[#0F1B2D] focus-visible:border-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus-visible:border-sky-400 dark:focus-visible:outline-sky-300';

  return (
    <main className="mx-auto max-w-[1360px] space-y-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-navy dark:text-sky-200">
            Compare two locations
          </h1>
          <p className="mt-1 text-sm text-[#0F1B2D]/75 dark:text-slate-300">
            Side-by-side rule-based risk score and monthly inputs for the same
            period.
          </p>
        </div>
        {compare && selectedIds.length > 0 && (
          <button
            type="button"
            onClick={compare.clear}
            className="inline-flex min-h-[44px] items-center rounded-lg border border-[#DDE4EC] bg-white px-3.5 text-sm font-medium text-navy hover:bg-[#F4F7FA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy dark:border-slate-700 dark:bg-slate-800 dark:text-sky-200 dark:hover:bg-slate-700"
          >
            Clear selection
          </button>
        )}
      </div>

      {pageError && (
        <p
          role="alert"
          className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-800 dark:bg-red-950/60 dark:text-red-200"
        >
          {pageError}
        </p>
      )}

      <section
        aria-label="Comparison controls"
        className="rounded-xl border border-[#DDE4EC] bg-white p-4 dark:border-slate-700 dark:bg-slate-900"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label
              htmlFor="compare-month"
              className="block text-xs font-medium text-[#0F1B2D]/80 dark:text-slate-300"
            >
              Month
            </label>
            <select
              id="compare-month"
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className={selectClass}
            >
              {MONTHS.map((name, index) => (
                <option key={name} value={index + 1}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="compare-year"
              className="block text-xs font-medium text-[#0F1B2D]/80 dark:text-slate-300"
            >
              Year
            </label>
            <select
              id="compare-year"
              value={year === null ? 'avg' : String(year)}
              onChange={(e) =>
                setYear(e.target.value === 'avg' ? null : Number(e.target.value))
              }
              className={selectClass}
            >
              <option value="avg">Average of all years</option>
              {(meta?.years ?? []).map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="compare-loc-1"
              className="block text-xs font-medium text-[#0F1B2D]/80 dark:text-slate-300"
            >
              Location 1
            </label>
            <select
              id="compare-loc-1"
              value={leftId}
              onChange={(e) => compare?.setSlot(0, e.target.value)}
              className={selectClass}
            >
              <option value="">Choose first location...</option>
              {sortedLocations.map((loc) => (
                <option key={loc.location_id} value={loc.location_id}>
                  {loc.name}
                  {loc.state ? ` (${loc.state})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="compare-loc-2"
              className="block text-xs font-medium text-[#0F1B2D]/80 dark:text-slate-300"
            >
              Location 2
            </label>
            <select
              id="compare-loc-2"
              value={rightId}
              onChange={(e) => compare?.setSlot(1, e.target.value)}
              className={selectClass}
            >
              <option value="">Choose second location...</option>
              {sortedLocations.map((loc) => (
                <option key={loc.location_id} value={loc.location_id}>
                  {loc.name}
                  {loc.state ? ` (${loc.state})` : ''}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {largestDiff && leftLocation && rightLocation && (
        <section
          aria-live="polite"
          className="rounded-xl border border-navy/25 bg-white p-4 dark:border-sky-500/40 dark:bg-slate-900"
        >
          <p className="text-xs font-semibold uppercase tracking-wider text-navy dark:text-sky-300">
            Largest input difference
          </p>
          <p className="mt-1 text-sm text-[#0F1B2D] dark:text-slate-200">
            <span className="font-semibold">{largestDiff.label}</span> differs
            most between these two locations:{' '}
            <span className="font-medium">{leftLocation.name}</span> (
            {largestDiff.leftVal}) vs.{' '}
            <span className="font-medium">{rightLocation.name}</span> (
            {largestDiff.rightVal}).
          </p>
        </section>
      )}

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <LocationCard
          location={leftLocation}
          detail={leftDetail}
          loading={leftLoading}
          error={leftError}
          threshold={meta?.threshold ?? 0.4915}
          showCompareButton={false}
        />
        <LocationCard
          location={rightLocation}
          detail={rightDetail}
          loading={rightLoading}
          error={rightError}
          threshold={meta?.threshold ?? 0.4915}
          showCompareButton={false}
        />
      </div>

      <Disclaimer />
    </main>
  );
}