import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiError } from '../api/client';
import logoUrl from '../assets/logo.svg';
import ChannelToggle from '../components/ChannelToggle';
import { useAuth } from '../hooks/useAuth';
import { useI18n } from '../i18n/i18nContextObject';
import type { Channel } from '../types';

export default function SignIn() {
  const navigate = useNavigate();
  const { requestOtp } = useAuth();
  const { t } = useI18n();

  const [channel, setChannel] = useState<Channel>('sms');
  const [phone, setPhone] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [consented, setConsented] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const handleChannelChange = (next: Channel) => {
    setChannel(next);
    setError(null);
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!consented || submitting) return;

    const identifier =
      channel === 'sms' ? `+91${phone.trim()}` : email.trim();

    setSubmitting(true);
    setError(null);

    try {
      const res = await requestOtp(channel, identifier);
      navigate('/verify', {
        state: {
          channel,
          identifier,
          sentTo: res.sent_to,
          cooldownSeconds: res.cooldown_seconds,
        },
      });
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        if (err.code === 'locked') {
          const secs = Number(err.extra.retry_after_seconds ?? 900);
          const mins = Math.max(1, Math.ceil(secs / 60));
          setError(t('errLocked', { minutes: mins }));
        } else {
          setError(err.message);
        }
      } else {
        setError(t('sendCodeFallbackError'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-[calc(100vh-64px)] max-w-md items-center justify-center px-4 py-10">
      <div className="w-full rounded-xl border border-[#DDE4EC] bg-white p-6 dark:border-slate-700 dark:bg-slate-900 sm:p-8">
        <div className="flex flex-col items-center text-center">
          <img
            src={logoUrl}
            alt="TAPSI logo"
            width={40}
            height={40}
            className="h-10 w-10"
          />
          <h1 className="mt-3 text-2xl font-bold text-navy dark:text-sky-200">
            {t('signInTitle')}
          </h1>
          <p className="mt-1.5 text-sm text-[#0F1B2D]/75 dark:text-slate-300">
            {t('signInSubtitle')}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
          <ChannelToggle
            value={channel}
            onChange={handleChannelChange}
            disabled={submitting}
          />

          {channel === 'sms' ? (
            <div>
              <label
                htmlFor="signin-phone"
                className="block text-sm font-medium text-[#0F1B2D] dark:text-slate-200"
              >
                {t('mobileLabel')}
              </label>
              <div className="mt-1.5 flex">
                <span className="inline-flex min-h-[44px] items-center rounded-l-lg border border-r-0 border-[#DDE4EC] bg-[#F4F7FA] px-3 text-sm font-medium text-[#0F1B2D]/80 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  +91
                </span>
                <input
                  id="signin-phone"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  maxLength={10}
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value.replace(/\D/g, '').slice(0, 10));
                    setError(null);
                  }}
                  placeholder="9876543210"
                  disabled={submitting}
                  className="block min-h-[44px] w-full rounded-r-lg border border-[#DDE4EC] bg-white px-3 py-2 text-sm text-[#0F1B2D] focus-visible:border-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus-visible:border-sky-400 dark:focus-visible:outline-sky-300"
                />
              </div>
            </div>
          ) : (
            <div>
              <label
                htmlFor="signin-email"
                className="block text-sm font-medium text-[#0F1B2D] dark:text-slate-200"
              >
                {t('emailLabel')}
              </label>
              <input
                id="signin-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError(null);
                }}
                placeholder="you@example.com"
                disabled={submitting}
                className="mt-1.5 block min-h-[44px] w-full rounded-lg border border-[#DDE4EC] bg-white px-3 py-2 text-sm text-[#0F1B2D] focus-visible:border-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus-visible:border-sky-400 dark:focus-visible:outline-sky-300"
              />
            </div>
          )}

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-800 dark:bg-red-950/60 dark:text-red-200"
            >
              {error}
            </p>
          )}

          <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-[#0F1B2D]/85 dark:text-slate-300">
            <input
              type="checkbox"
              checked={consented}
              onChange={(e) => setConsented(e.target.checked)}
              disabled={submitting}
              className="mt-0.5 h-5 w-5 shrink-0 rounded border-[#DDE4EC] text-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy dark:border-slate-600 dark:bg-slate-800"
            />
            <span>{t('consentText')}</span>
          </label>

          <button
            type="submit"
            disabled={!consented || submitting}
            className="min-h-[44px] w-full rounded-lg bg-navy px-4 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy disabled:cursor-not-allowed disabled:opacity-50 dark:bg-sky-600 dark:hover:bg-sky-500"
          >
            {submitting ? t('sendingCode') : t('sendCode')}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-[#0F1B2D]/70 dark:text-slate-400">
          {t('browseWithoutAccount')}
        </p>
      </div>
    </main>
  );
}