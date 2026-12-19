import { useContext } from 'react';
import { CompareContext } from '../context/compareContextObject';
import { useTheme } from '../context/themeContextObject';
import { useI18n } from '../i18n/i18nContextObject';
import { fmt } from '../lib/format';
import { colorFor } from '../lib/risk';
import type { Detail, Location } from '../types';

interface LocationCardProps {
  location: Location | null;
  detail: Detail | null;
  loading: boolean;
  error: string | null;
  threshold: number;
  onRetry?: () => void;
  showCompareButton?: boolean;
}

export default function LocationCard({
  location,
  detail,
  loading,
  error,
  threshold,
  onRetry,
  showCompareButton = true,
}: LocationCardProps) {
  const compare = useContext(CompareContext);
  const { theme } = useTheme();
  const { t } = useI18n();

  if (!location) {
    return (
      <aside
        aria-live="polite"
        className="flex flex-col justify-center rounded-xl border border-[#DDE4EC] bg-white p-5 dark:border-slate-700 dark:bg-slate-900"
      >
        <p className="text-xs font-semibold uppercase tracking-wider text-[#0F1B2D]/60 dark:text-slate-400">
          {t('selectedLocation')}
        </p>
        <p className="mt-2 text-sm text-[#0F1B2D]/80 dark:text-slate-300">
          {t('selectPrompt')}
        </p>
      </aside>
    );
  }

  const placeParts = [location.city, location.state].filter(Boolean).join(', ');
  const subtitle = [placeParts, location.place_type].filter(Boolean).join(' · ');

  const scorePct = detail
    ? Math.max(0, Math.min(100, detail.score * 100))
    : 0;
  const gaugeColor = detail
    ? theme === 'dark'
      ? detail.label === 'Unsafe'
        ? '#FBBF24'
        : '#38BDF8'
      : colorFor(detail.label)
    : '#2B6CB0';
  const trackColor = theme === 'dark' ? '#334155' : '#e6eef5';
  const translatedLabel = detail
    ? detail.label === 'Unsafe'
      ? t('unsafe')
      : t('safe')
    : '';

  const isInCompare = compare?.ids.includes(location.location_id) ?? false;

  const inputRows = detail
    ? [
        { label: t('inputRainfall'), value: fmt(detail.inputs.rainfall_mm, 1) },
        {
          label: t('inputTemperature'),
          value: fmt(detail.inputs.temperature_c, 1),
        },
        {
          label: t('inputHumidity'),
          value: fmt(detail.inputs.humidity_percent, 1),
        },
        {
          label: t('inputLandslide'),
          value: fmt(detail.inputs.landslide_risk, 2),
        },
        {
          label: t('inputCrime'),
          value: fmt(detail.inputs.crime_rate, 1),
        },
        {
          label: t('inputTouristDensity'),
          value: fmt(detail.inputs.tourist_density, 1),
        },
      ]
    : [];

  return (
    <aside
      aria-live="polite"
      className="rounded-xl border border-[#DDE4EC] bg-white p-5 dark:border-slate-700 dark:bg-slate-900"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#0F1B2D]/60 dark:text-slate-400">
            {t('selectedLocation')}
          </p>
          <h2 className="mt-1 text-xl font-bold text-navy dark:text-sky-200">
            {location.name}
          </h2>
          {subtitle && (
            <p className="mt-0.5 text-sm text-[#0F1B2D]/75 dark:text-slate-300">
              {subtitle}
            </p>
          )}
        </div>

        {showCompareButton && compare && (
          <button
            type="button"
            onClick={() =>
              isInCompare
                ? compare.removeId(location.location_id)
                : compare.addId(location.location_id)
            }
            className={[
              'inline-flex min-h-[36px] shrink-0 items-center rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy dark:focus-visible:outline-sky-300',
              isInCompare
                ? 'border-navy bg-navy text-white hover:opacity-90 dark:border-sky-500 dark:bg-sky-600'
                : 'border-[#DDE4EC] bg-[#F4F7FA] text-navy hover:bg-[#E6EEF5] dark:border-slate-700 dark:bg-slate-800 dark:text-sky-200 dark:hover:bg-slate-700',
            ].join(' ')}
          >
            {isInCompare ? t('addedToCompare') : t('addToCompare')}
          </button>
        )}
      </div>

      {loading && (
        <p className="mt-6 text-sm text-[#0F1B2D]/70 dark:text-slate-400">
          {t('loading')}
        </p>
      )}

      {error && !loading && (
        <div
          role="alert"
          className="mt-4 space-y-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-800 dark:border-red-800 dark:bg-red-950/60 dark:text-red-200"
        >
          <p>{error}</p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex min-h-[44px] items-center rounded-md border border-red-300 bg-white px-3 text-xs font-medium text-red-800 hover:bg-red-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700 dark:border-red-700 dark:bg-slate-900 dark:text-red-200 dark:hover:bg-red-900/40"
            >
              {t('tryAgain')}
            </button>
          )}
        </div>
      )}

      {detail && !loading && !error && (
        <div className="mt-5 space-y-5">
          <div className="flex items-center gap-4">
            <div
              className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-full"
              style={{
                background: `conic-gradient(${gaugeColor} ${scorePct}%, ${trackColor} ${scorePct}% 100%)`,
              }}
              aria-label={`${t('riskScoreCaption')} ${detail.score.toFixed(2)}, ${translatedLabel}`}
            >
              <div className="flex h-[74px] w-[74px] items-center justify-center rounded-full bg-white dark:bg-slate-900">
                <span className="text-xl font-bold text-[#0F1B2D] dark:text-slate-100">
                  {detail.score.toFixed(2)}
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-medium text-[#0F1B2D]/75 dark:text-slate-300">
                {t('riskScoreCaption')}
              </p>
              <div>
                <span
                  className={
                    detail.label === 'Unsafe'
                      ? 'inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-900/60 dark:text-amber-200'
                      : 'inline-flex items-center rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-semibold text-blue-800 dark:bg-sky-900/60 dark:text-sky-200'
                  }
                >
                  {translatedLabel}
                </span>
              </div>
              <p className="text-xs text-[#0F1B2D]/70 dark:text-slate-400">
                {t('thresholdNote', { threshold })}
              </p>
            </div>
          </div>

          <div className="border-t border-[#DDE4EC] pt-4 dark:border-slate-700">
            <h3 className="text-sm font-semibold text-navy dark:text-sky-200">
              {t('inputsHeading')}
            </h3>
            <dl className="mt-2.5 divide-y divide-[#DDE4EC]/70 text-sm dark:divide-slate-800">
              {inputRows.map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between gap-2 py-1.5"
                >
                  <dt className="text-[#0F1B2D]/75 dark:text-slate-300">
                    {row.label}
                  </dt>
                  <dd className="font-medium text-[#0F1B2D] dark:text-slate-100">
                    {row.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      )}
    </aside>
  );
}