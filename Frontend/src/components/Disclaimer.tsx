import { useI18n } from '../i18n/i18nContextObject';

export default function Disclaimer() {
  const { t } = useI18n();

  return (
    <aside
      role="note"
      className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm leading-relaxed text-[#0F1B2D] dark:border-amber-700/70 dark:bg-amber-950/40 dark:text-amber-100"
    >
      <p className="font-semibold text-amber-900 dark:text-amber-300">
        {t('disclaimerHeading')}
      </p>
      <p className="mt-1">{t('disclaimerBody')}</p>
    </aside>
  );
}