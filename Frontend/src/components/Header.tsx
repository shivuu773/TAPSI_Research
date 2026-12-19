import { useContext } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import logoUrl from '../assets/logo.svg';
import { CompareContext } from '../context/compareContextObject';
import { useTheme } from '../context/themeContextObject';
import { useAuth } from '../hooks/useAuth';
import { useI18n } from '../i18n/i18nContextObject';

export default function Header() {
  const { status, user, logout } = useAuth();
  const compare = useContext(CompareContext);
  const { theme, toggleTheme } = useTheme();
  const { lang, setLang, t } = useI18n();
  const navigate = useNavigate();

  const compareCount = compare?.ids.length ?? 0;

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    [
      'inline-flex min-h-[44px] items-center whitespace-nowrap border-b-2 px-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy dark:focus-visible:outline-sky-300',
      isActive
        ? 'border-navy text-navy dark:border-sky-300 dark:text-sky-300'
        : 'border-transparent text-[#0F1B2D]/80 hover:text-navy dark:text-slate-300 dark:hover:text-sky-200',
    ].join(' ');

  const handleSignOut = async () => {
    await logout();
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-30 border-b border-[#DDE4EC] bg-white dark:border-slate-700 dark:bg-slate-900">
      <div className="mx-auto flex min-h-16 max-w-[1360px] flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-1 sm:flex-nowrap sm:px-6 sm:py-0">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
          <Link
            to="/"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy dark:focus-visible:outline-sky-300"
          >
            <img
              src={logoUrl}
              alt="TAPSI logo"
              width={32}
              height={32}
              className="h-8 w-8 shrink-0"
            />
            <span className="text-lg font-bold tracking-wider text-navy dark:text-sky-200">
              TAPSI
            </span>
          </Link>

          <nav aria-label="Main" className="flex items-center gap-4 sm:gap-5">
            <NavLink to="/" end className={navLinkClass}>
              {t('navRiskMap')}
            </NavLink>
            <NavLink to="/compare" className={navLinkClass}>
              {t('navCompare')}
              {compareCount > 0 ? ` (${compareCount})` : ''}
            </NavLink>
            <NavLink to="/guides" className={navLinkClass}>
              {t('navGuides')}
            </NavLink>
            <NavLink to="/about" className={navLinkClass}>
              {t('navAbout')}
            </NavLink>
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          <div
            role="group"
            aria-label={t('languageSwitchLabel')}
            className="inline-flex items-center rounded-lg border border-[#DDE4EC] bg-[#F4F7FA] p-0.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-800"
          >
            <button
              type="button"
              onClick={() => setLang('en')}
              aria-pressed={lang === 'en'}
              className={[
                'min-h-[36px] rounded-md px-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy dark:focus-visible:outline-sky-300',
                lang === 'en'
                  ? 'bg-white text-navy shadow-xs dark:bg-slate-700 dark:text-sky-200'
                  : 'text-[#0F1B2D]/75 hover:text-navy dark:text-slate-300 dark:hover:text-white',
              ].join(' ')}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setLang('hi')}
              aria-pressed={lang === 'hi'}
              className={[
                'min-h-[36px] rounded-md px-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy dark:focus-visible:outline-sky-300',
                lang === 'hi'
                  ? 'bg-white text-navy shadow-xs dark:bg-slate-700 dark:text-sky-200'
                  : 'text-[#0F1B2D]/75 hover:text-navy dark:text-slate-300 dark:hover:text-white',
              ].join(' ')}
            >
              हिन्दी
            </button>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={
              theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
            }
            title={
              theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
            }
            className="inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-lg border border-[#DDE4EC] bg-white text-[#0F1B2D] transition-colors hover:bg-[#F4F7FA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy dark:border-slate-700 dark:bg-slate-800 dark:text-amber-300 dark:hover:bg-slate-700 dark:focus-visible:outline-sky-300"
          >
            {theme === 'dark' ? (
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-5 w-5"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2" />
                <path d="M12 20v2" />
                <path d="m4.93 4.93 1.41 1.41" />
                <path d="m17.66 17.66 1.41 1.41" />
                <path d="M2 12h2" />
                <path d="M20 12h2" />
                <path d="m6.34 17.66-1.41 1.41" />
                <path d="m19.07 4.93-1.41 1.41" />
              </svg>
            ) : (
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-5 w-5"
                aria-hidden="true"
              >
                <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
              </svg>
            )}
          </button>

          {status === 'signedIn' && user ? (
            <>
              <Link
                to="/profile"
                className="inline-flex min-h-[44px] max-w-[130px] items-center truncate rounded-md px-1 text-xs font-medium text-[#0F1B2D]/80 hover:text-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy dark:text-slate-300 dark:hover:text-sky-200 dark:focus-visible:outline-sky-300 sm:max-w-[200px]"
              >
                {user.identifier_masked}
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-lg border border-[#DDE4EC] bg-white px-3.5 text-sm font-medium text-navy transition-colors hover:bg-[#F4F7FA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy dark:border-slate-700 dark:bg-slate-800 dark:text-sky-200 dark:hover:bg-slate-700 dark:focus-visible:outline-sky-300"
              >
                {t('signOut')}
              </button>
            </>
          ) : (
            <Link
              to="/signin"
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-lg bg-navy px-4 text-sm font-medium text-white transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy dark:bg-sky-600 dark:hover:bg-sky-500 dark:focus-visible:outline-sky-300"
            >
              {t('signIn')}
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}