import { useEffect, useMemo, useState } from 'react';
import { source } from '../api/client';
import Disclaimer from '../components/Disclaimer';
import FilterBar from '../components/FilterBar';
import ImportanceChart from '../components/ImportanceChart';
import LocationCard from '../components/LocationCard';
import RiskMap from '../components/RiskMap';
import StatTiles from '../components/StatTiles';
import TopList from '../components/TopList';
import { useDebounce } from '../hooks/useDebounce';
import type {
  Detail,
  Importance,
  Location,
  Meta,
  Point,
  YearChoice,
} from '../types';

export default function Dashboard() {
  const [locations, setLocations] = useState<Location[]>([]);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [importance, setImportance] = useState<Importance[]>([]);
  const [points, setPoints] = useState<Point[]>([]);

  const [month, setMonth] = useState<number>(7);
  const [year, setYear] = useState<YearChoice>(null);
  const [stateFilter, setStateFilter] = useState<string>('');
  const [typeFilter, setTypeFilter] = useState<string>('');
  const [query, setQuery] = useState<string>('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [loadingInitial, setLoadingInitial] = useState<boolean>(true);
  const [loadingPoints, setLoadingPoints] = useState<boolean>(true);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [detailLoading, setDetailLoading] = useState<boolean>(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState<number>(0);
  const [detailReloadKey, setDetailReloadKey] = useState<number>(0);

  const debouncedQuery = useDebounce(query, 250);

  useEffect(() => {
    let cancelled = false;
    setLoadingInitial(true);

    Promise.all([source.locations(), source.meta(), source.importance()])
      .then(([locs, metaData, imp]) => {
        if (cancelled) return;
        setLocations(locs);
        setMeta(metaData);
        setImportance(imp);
        setError(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(
          err instanceof Error
            ? `Unable to load dashboard data: ${err.message}`
            : 'Unable to load dashboard data. Please refresh and try again.'
        );
      })
      .finally(() => {
        if (!cancelled) setLoadingInitial(false);
      });

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  useEffect(() => {
    let cancelled = false;
    setLoadingPoints(true);

    source
      .points(month, year)
      .then((pts) => {
        if (cancelled) return;
        setPoints(pts);
        setError(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(
          err instanceof Error
            ? `Unable to load risk points: ${err.message}`
            : 'Unable to load risk points for the selected period.'
        );
      })
      .finally(() => {
        if (!cancelled) setLoadingPoints(false);
      });

    return () => {
      cancelled = true;
    };
  }, [month, year, reloadKey]);

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      setDetailLoading(false);
      setDetailError(null);
      return;
    }

    let cancelled = false;
    setDetailLoading(true);
    setDetailError(null);

    source
      .detail(selectedId, month, year)
      .then((data) => {
        if (cancelled) return;
        setDetail(data);
        setDetailLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setDetail(null);
        setDetailError(
          err instanceof Error
            ? err.message
            : 'Unable to load location details.'
        );
        setDetailLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedId, month, year, detailReloadKey]);

  const states = useMemo(() => {
    const unique = new Set<string>();
    for (const loc of locations) {
      if (loc.state) unique.add(loc.state);
    }
    return Array.from(unique).sort((a, b) => a.localeCompare(b));
  }, [locations]);

  const placeTypes = useMemo(() => {
    const unique = new Set<string>();
    for (const loc of locations) {
      if (loc.place_type) unique.add(loc.place_type);
    }
    return Array.from(unique).sort((a, b) => a.localeCompare(b));
  }, [locations]);

  const locationById = useMemo(() => {
    const map = new Map<string, Location>();
    for (const loc of locations) {
      map.set(loc.location_id, loc);
    }
    return map;
  }, [locations]);

  const names = useMemo(() => {
    const map = new Map<string, string>();
    for (const loc of locations) {
      map.set(loc.location_id, loc.name);
    }
    return map;
  }, [locations]);

  const visiblePoints = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    const allowedIds = new Set<string>();

    for (const loc of locations) {
      if (stateFilter && loc.state !== stateFilter) continue;
      if (typeFilter && loc.place_type !== typeFilter) continue;
      if (q && !loc.name.toLowerCase().includes(q)) continue;
      allowedIds.add(loc.location_id);
    }

    return points.filter((p) => allowedIds.has(p.location_id));
  }, [locations, points, stateFilter, typeFilter, debouncedQuery]);

  const unsafeCount = useMemo(
    () => visiblePoints.filter((p) => p.label === 'Unsafe').length,
    [visiblePoints]
  );

  const topItems = useMemo(() => {
    return [...visiblePoints]
      .sort((a, b) => b.score - a.score)
      .slice(0, 8)
      .map((p) => ({
        id: p.location_id,
        name: names.get(p.location_id) ?? p.location_id,
        score: p.score,
        label: p.label,
      }));
  }, [visiblePoints, names]);

  const selectedLocation = selectedId
    ? locationById.get(selectedId) ?? null
    : null;

  const fitKey = `${stateFilter}|${typeFilter}|${debouncedQuery.trim().toLowerCase()}`;
  const isLoading = loadingInitial || loadingPoints;
  const hasFilters = Boolean(stateFilter || typeFilter || query.trim());

  const clearFilters = () => {
    setStateFilter('');
    setTypeFilter('');
    setQuery('');
  };

  return (
    <main className="mx-auto max-w-[1360px] space-y-5 p-4 sm:p-6">
      {meta?.sample && (
        <div
          role="status"
          className="rounded-xl border border-yellow-300 bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-900 dark:border-yellow-700/70 dark:bg-yellow-950/50 dark:text-yellow-200"
        >
          Sample demo data (not real)
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-800 dark:bg-red-950/60 dark:text-red-200"
        >
          <p>{error}</p>
          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            className="inline-flex min-h-[44px] shrink-0 items-center rounded-lg border border-red-300 bg-white px-3.5 text-xs font-medium text-red-800 hover:bg-red-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700 dark:border-red-700 dark:bg-slate-900 dark:text-red-200 dark:hover:bg-red-900/40"
          >
            Try again
          </button>
        </div>
      )}

      <FilterBar
        month={month}
        onMonthChange={setMonth}
        year={year}
        onYearChange={setYear}
        years={meta?.years ?? []}
        state={stateFilter}
        onStateChange={setStateFilter}
        states={states}
        placeType={typeFilter}
        onPlaceTypeChange={setTypeFilter}
        placeTypes={placeTypes}
        query={query}
        onQueryChange={setQuery}
      />

      <div aria-live="polite">
        <StatTiles shown={visiblePoints.length} unsafe={unsafeCount} />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[2fr_1fr]">
        <section className="rounded-xl border border-[#DDE4EC] bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h1 className="text-lg font-semibold text-navy dark:text-sky-200">
              Rule-based risk by location
            </h1>
            <p className="text-xs text-[#0F1B2D]/70 dark:text-slate-400">
              {isLoading
                ? 'Loading...'
                : 'Click a marker for details (or use the list below with keyboard)'}
            </p>
          </div>

          {!isLoading && !error && visiblePoints.length === 0 ? (
            <div className="flex h-[320px] flex-col items-center justify-center rounded-lg border border-dashed border-[#DDE4EC] bg-[#F4F7FA] p-6 text-center dark:border-slate-700 dark:bg-slate-800/60 sm:h-[420px]">
              <p className="text-sm font-medium text-[#0F1B2D] dark:text-slate-200">
                No locations match the current filters.
              </p>
              {hasFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="mt-3 inline-flex min-h-[44px] items-center rounded-lg bg-navy px-4 text-sm font-medium text-white transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy dark:bg-sky-600 dark:hover:bg-sky-500"
                >
                  Clear filters
                </button>
              )}
            </div>
          ) : (
            <RiskMap
              points={visiblePoints}
              names={names}
              selectedId={selectedId}
              onSelect={setSelectedId}
              fitKey={fitKey}
            />
          )}
        </section>

        <LocationCard
          location={selectedLocation}
          detail={detail}
          loading={detailLoading}
          error={detailError}
          threshold={meta?.threshold ?? 0.4915}
          onRetry={() => setDetailReloadKey((k) => k + 1)}
        />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <TopList
          items={topItems}
          onSelect={setSelectedId}
          selectedId={selectedId}
        />
        <ImportanceChart data={importance} />
        <div className="self-start">
          <Disclaimer />
        </div>
      </div>
    </main>
  );
}