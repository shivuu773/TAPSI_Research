import { COLORS } from '../config';
import type { I18nKey } from '../i18n/en';
import { useI18n } from '../i18n/i18nContextObject';
import type { YearChoice } from '../types';

interface FilterBarProps {
  month: number;
  onMonthChange: (month: number) => void;
  year: YearChoice;
  onYearChange: (year: YearChoice) => void;
  years: number[];
  state: string;
  onStateChange: (state: string) => void;
  states: string[];
  placeType: string;
  onPlaceTypeChange: (placeType: string) => void;
  placeTypes: string[];
  query: string;
  onQueryChange: (query: string) => void;
}

const MONTH_KEYS: I18nKey[] = [
  'month_1',
  'month_2',
  'month_3',
  'month_4',
  'month_5',
  'month_6',
  'month_7',
  'month_8',
  'month_9',
  'month_10',
  'month_11',
  'month_12',
];

export default function FilterBar({
  month,
  onMonthChange,
  year,
  onYearChange,
  years,
  state,
  onStateChange,
  states,
  placeType,
  onPlaceTypeChange,
  placeTypes,
  query,
  onQueryChange,
}: FilterBarProps) {
  const { t } = useI18n();

  const fieldClass =
    'mt-1 block min-h-[44px] w-full rounded-lg border border-[#DDE4EC] bg-white px-3 py-2 text-sm text-[#0F1B2D] focus-visible:border-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus-visible:border-sky-400 dark:focus-visible:outline-sky-300';

  return (
    <section
      aria-label={t('filtersRegion')}
      className="rounded-xl border border-[#DDE4EC] bg-white p-4 dark:border-slate-700 dark:bg-slate-900"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="grid w-full flex-1 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label
              htmlFor="filter-month"
              className="block text-xs font-medium text-[#0F1B2D]/80 dark:text-slate-300"
            >
              {t('monthLabel')}
            </label>
            <select
              id="filter-month"
              value={month}
              onChange={(e) => onMonthChange(Number(e.target.value))}
              className={fieldClass}
            >
              {MONTH_KEYS.map((key, index) => (
                <option key={key} value={index + 1}>
                  {t(key)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-year"
              className="block text-xs font-medium text-[#0F1B2D]/80 dark:text-slate-300"
            >
              {t('yearLabel')}
            </label>
            <select
              id="filter-year"
              value={year === null ? 'avg' : String(year)}
              onChange={(e) => {
                const val = e.target.value;
                onYearChange(val === 'avg' ? null : Number(val));
              }}
              className={fieldClass}
            >
              <option value="avg">{t('avgAllYears')}</option>
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-state"
              className="block text-xs font-medium text-[#0F1B2D]/80 dark:text-slate-300"
            >
              {t('stateLabel')}
            </label>
            <select
              id="filter-state"
              value={state}
              onChange={(e) => onStateChange(e.target.value)}
              className={fieldClass}
            >
              <option value="">{t('allStates')}</option>
              {states.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-type"
              className="block text-xs font-medium text-[#0F1B2D]/80 dark:text-slate-300"
            >
              {t('placeTypeLabel')}
            </label>
            <select
              id="filter-type"
              value={placeType}
              onChange={(e) => onPlaceTypeChange(e.target.value)}
              className={fieldClass}
            >
              <option value="">{t('allTypes')}</option>
              {placeTypes.map((pt) => (
                <option key={pt} value={pt}>
                  {pt}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-search"
              className="block text-xs font-medium text-[#0F1B2D]/80 dark:text-slate-300"
            >
              {t('searchLabel')}
            </label>
            <input
              id="filter-search"
              type="search"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder={t('searchPlaceholder')}
              className={fieldClass}
            />
          </div>
        </div>

        <div
          aria-label={t('legendLabel')}
          className="flex shrink-0 items-center gap-4 pb-1 text-sm text-[#0F1B2D] dark:text-slate-200"
        >
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-3 w-3 rounded-full"
              style={{ backgroundColor: COLORS.safe }}
              aria-hidden="true"
            />
            <span className="dark:text-sky-300">{t('safe')}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-3 w-3 rounded-full"
              style={{ backgroundColor: COLORS.unsafe }}
              aria-hidden="true"
            />
            <span className="dark:text-amber-300">{t('unsafe')}</span>
          </span>
        </div>
      </div>
    </section>
  );
}