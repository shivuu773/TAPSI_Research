import { useI18n } from '../i18n/i18nContextObject';
import { fmt, pct } from '../lib/format';

interface StatTilesProps {
  shown: number;
  unsafe: number;
}

export default function StatTiles({ shown, unsafe }: StatTilesProps) {
  const { t } = useI18n();
  const share = shown > 0 ? pct(unsafe / shown) : '0%';

  return (
    <section
      aria-label={t('statsRegion')}
      className="grid grid-cols-1 gap-4 sm:grid-cols-3"
    >
      <div className="rounded-xl border border-[#DDE4EC] bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
        <p className="text-xs font-medium uppercase tracking-wide text-[#0F1B2D]/70 dark:text-slate-400">
          {t('locationsShown')}
        </p>
        <p className="mt-1 text-2xl font-bold text-navy dark:text-sky-300">
          {fmt(shown, 0)}
        </p>
      </div>

      <div className="rounded-xl border border-[#DDE4EC] bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
        <p className="text-xs font-medium uppercase tracking-wide text-[#0F1B2D]/70 dark:text-slate-400">
          {t('labelledUnsafe')}
        </p>
        <p className="mt-1 text-2xl font-bold text-unsafe dark:text-amber-300">
          {fmt(unsafe, 0)}
        </p>
      </div>

      <div className="rounded-xl border border-[#DDE4EC] bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
        <p className="text-xs font-medium uppercase tracking-wide text-[#0F1B2D]/70 dark:text-slate-400">
          {t('shareUnsafe')}
        </p>
        <p className="mt-1 text-2xl font-bold text-[#0F1B2D] dark:text-slate-100">
          {share}
        </p>
      </div>
    </section>
  );
}