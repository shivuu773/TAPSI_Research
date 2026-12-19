import { useI18n } from '../i18n/i18nContextObject';
import type { Importance } from '../types';

interface ImportanceChartProps {
  data: Importance[];
}

export default function ImportanceChart({ data }: ImportanceChartProps) {
  const { t } = useI18n();
  const sorted = [...data].sort((a, b) => b.value - a.value);
  const maxVal =
    sorted.length > 0 ? Math.max(...sorted.map((d) => d.value), 0) : 0;

  return (
    <section className="rounded-xl border border-[#DDE4EC] bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
      <h2 className="text-base font-semibold text-navy dark:text-sky-200">
        {t('importanceTitle')}
      </h2>
      <p className="mt-1 text-xs leading-relaxed text-[#0F1B2D]/70 dark:text-slate-400">
        {t('importanceCaption')}
      </p>

      {sorted.length === 0 ? (
        <p className="mt-4 text-sm text-[#0F1B2D]/70 dark:text-slate-400">
          {t('importanceEmpty')}
        </p>
      ) : (
        <div className="mt-4 space-y-2.5">
          {sorted.map((item) => {
            const widthPct =
              maxVal > 0 ? Math.max(2, (item.value / maxVal) * 100) : 0;

            return (
              <div key={item.feature} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate font-medium text-[#0F1B2D] dark:text-slate-200">
                    {item.feature}
                  </span>
                  <span className="shrink-0 font-mono text-[#0F1B2D]/80 dark:text-slate-300">
                    {item.value.toFixed(3)}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#E6EEF5] dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-navy dark:bg-sky-400"
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}