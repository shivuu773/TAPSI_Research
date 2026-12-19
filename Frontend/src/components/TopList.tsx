import { useI18n } from '../i18n/i18nContextObject';
import { colorFor } from '../lib/risk';
import type { Label } from '../types';

export interface TopListItem {
  id: string;
  name: string;
  score: number;
  label: Label;
}

interface TopListProps {
  items: TopListItem[];
  onSelect: (id: string) => void;
  selectedId?: string | null;
}

export default function TopList({ items, onSelect, selectedId }: TopListProps) {
  const { t } = useI18n();
  const topItems = items.slice(0, 8);

  return (
    <section className="rounded-xl border border-[#DDE4EC] bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
      <h2 className="text-base font-semibold text-navy dark:text-sky-200">
        {t('topListTitle')}
      </h2>

      {topItems.length === 0 ? (
        <p className="mt-3 text-sm text-[#0F1B2D]/70 dark:text-slate-400">
          {t('topListEmpty')}
        </p>
      ) : (
        <ol className="mt-3 space-y-1">
          {topItems.map((item, index) => {
            const isSelected = item.id === selectedId;
            const translatedLabel =
              item.label === 'Unsafe' ? t('unsafe') : t('safe');
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => onSelect(item.id)}
                  aria-pressed={isSelected}
                  className={[
                    'flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy dark:focus-visible:outline-sky-300',
                    isSelected
                      ? 'bg-[#F4F7FA] font-semibold text-navy ring-1 ring-navy/30 dark:bg-slate-800 dark:text-sky-200 dark:ring-sky-400/40'
                      : 'text-[#0F1B2D] hover:bg-[#F4F7FA] dark:text-slate-200 dark:hover:bg-slate-800',
                  ].join(' ')}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="w-5 shrink-0 text-xs font-medium text-[#0F1B2D]/60 dark:text-slate-400">
                      {index + 1}.
                    </span>
                    <span className="truncate">{item.name}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    <span
                      className="inline-block h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: colorFor(item.label) }}
                      aria-hidden="true"
                    />
                    <span className="sr-only">{translatedLabel}</span>
                    <span className="w-9 text-right font-mono text-xs font-medium">
                      {item.score.toFixed(2)}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}