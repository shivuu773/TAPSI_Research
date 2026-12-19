import Disclaimer from '../components/Disclaimer';
import { useI18n } from '../i18n/i18nContextObject';

export default function About() {
  const { t } = useI18n();

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <article className="space-y-6 rounded-xl border border-[#DDE4EC] bg-white p-6 dark:border-slate-700 dark:bg-slate-900 sm:p-8">
        <header>
          <h1 className="text-2xl font-bold text-navy dark:text-sky-200 sm:text-3xl">
            {t('aboutTitle')}
          </h1>
          <p className="mt-3 text-base leading-relaxed text-[#0F1B2D] dark:text-slate-200">
            {t('aboutIntro')}
          </p>
        </header>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-navy dark:text-sky-200">
            {t('aboutHowTitle')}
          </h2>
          <p className="text-sm leading-relaxed text-[#0F1B2D] dark:text-slate-300">
            {t('aboutHowBody')}
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-navy dark:text-sky-200">
            {t('aboutLimitsTitle')}
          </h2>
          <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-[#0F1B2D] dark:text-slate-300">
            <li>{t('aboutLimit1')}</li>
            <li>{t('aboutLimit2')}</li>
            <li>{t('aboutLimit3')}</li>
            <li>{t('aboutLimit4')}</li>
            <li>{t('aboutLimit5')}</li>
          </ul>
        </section>

        <Disclaimer />
      </article>
    </main>
  );
}