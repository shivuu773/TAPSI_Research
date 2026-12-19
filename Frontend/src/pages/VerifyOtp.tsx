import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ApiError } from '../api/client';
import OtpInput from '../components/OtpInput';
import { DATA_MODE } from '../config';
import { useAuth } from '../hooks/useAuth';
import { useI18n } from '../i18n/i18nContextObject';
import type { Channel } from '../types';

interface VerifyLocationState {
  channel: Channel;
  identifier: string;
  sentTo: string;
  cooldownSeconds?: number;
}

function formatCountdown(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function VerifyOtp() {
  const location = useLocation();
  const navigate = useNavigate();
  const { verifyOtp, requestOtp } = useAuth();
  const { t } = useI18n();

  const state = location.state as VerifyLocationState | null;

  const [code, setCode] = useState<string>('');
  const [countdown, setCountdown] = useState<number>(
    state?.cooldownSeconds ?? 30
  );
  const [verifying, setVerifying] = useState<boolean>(false);
  const [resending, setResending] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = window.setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => {
      window.clearInterval(timer);
    };
  }, [countdown]);

  if (!state || !state.channel || !state.identifier || !state.sentTo) {
    return <Navigate to="/signin" replace />;
  }

  const mapVerifyError = (err: unknown): string => {
    if (err instanceof ApiError) {
      if (err.code === 'invalid_code') {
        const left = Number(err.extra.attempts_left ?? 0);
        return t('errInvalidCode', { attempts: left });
      }
      if (err.code === 'locked') {
        const secs = Number(err.extra.retry_after_seconds ?? 900);
        const mins = Math.max(1, Math.ceil(secs / 60));
        return t('errLocked', { minutes: mins });
      }
      if (err.code === 'resend_too_soon') {
        const secs = Number(err.extra.retry_after_seconds ?? 30);
        return t('errResendSoon', { seconds: secs });
      }
      if (err.code === 'hourly_limit' || err.code === 'rate_limited') {
        return t('errRateLimited');
      }
      return err.message;
    }
    return t('errVerifyFallback');
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (code.length !== 6 || verifying) return;

    setVerifying(true);
    setError(null);

    try {
      await verifyOtp(state.channel, state.identifier, code);
      navigate('/profile', { replace: true });
    } catch (err: unknown) {
      setError(mapVerifyError(err));
    } finally {
      setVerifying(false);
    }
  };

  const handleResend = async () => {
    if (countdown > 0 || resending) return;
    setResending(true);
    setError(null);

    try {
      const res = await requestOtp(state.channel, state.identifier);
      setCountdown(res.cooldown_seconds);
      setCode('');
    } catch (err: unknown) {
      setError(mapVerifyError(err));
    } finally {
      setResending(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-[calc(100vh-64px)] max-w-md items-center justify-center px-4 py-10">
      <div className="w-full rounded-xl border border-[#DDE4EC] bg-white p-6 dark:border-slate-700 dark:bg-slate-900 sm:p-8">
        <h1 className="text-2xl font-bold text-navy dark:text-sky-200">
          {t('verifyTitle')}
        </h1>
        <p className="mt-1.5 text-sm text-[#0F1B2D]/80 dark:text-slate-300">
          {t('sentTo')}{' '}
          <span className="font-medium text-[#0F1B2D] dark:text-slate-100">
            {state.sentTo}
          </span>{' '}
          <Link
            to="/signin"
            className="inline-flex min-h-[44px] items-center font-medium text-navy underline underline-offset-2 hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy dark:text-sky-300 dark:focus-visible:outline-sky-300"
          >
            {state.channel === 'email' ? t('changeEmail') : t('changeNumber')}
          </Link>
        </p>

        {DATA_MODE === 'demo' && (
          <div className="mt-4 rounded-lg border border-dashed border-navy/40 bg-[#F4F7FA] px-3 py-2 text-xs text-navy dark:border-sky-400/50 dark:bg-slate-800 dark:text-sky-200">
            {t('demoCodeHint')}{' '}
            <span className="font-mono font-semibold">123456</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <OtpInput
            value={code}
            onChange={(val) => {
              setCode(val);
              if (error) setError(null);
            }}
            disabled={verifying}
            hasError={Boolean(error)}
          />

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-800 dark:bg-red-950/60 dark:text-red-200"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={code.length !== 6 || verifying}
            className="min-h-[44px] w-full rounded-lg bg-navy px-4 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy disabled:cursor-not-allowed disabled:opacity-50 dark:bg-sky-600 dark:hover:bg-sky-500"
          >
            {verifying ? t('verifyingButton') : t('verifyButton')}
          </button>
        </form>

        <div className="mt-4 text-center text-sm">
          {countdown > 0 ? (
            <p className="py-2 text-[#0F1B2D]/70 dark:text-slate-400">
              {t('resendIn')}{' '}
              <span className="font-mono font-medium text-[#0F1B2D] dark:text-slate-200">
                {formatCountdown(countdown)}
              </span>
            </p>
          ) : (
            <button
              type="button"
              onClick={handleResend}
              disabled={resending}
              className="inline-flex min-h-[44px] items-center justify-center rounded-md px-3 font-medium text-navy underline underline-offset-2 hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy disabled:opacity-50 dark:text-sky-300"
            >
              {resending ? t('resendingButton') : t('resendButton')}
            </button>
          )}
        </div>

        <p className="mt-5 text-center text-xs leading-relaxed text-[#0F1B2D]/70 dark:text-slate-400">
          {t('codeNote')}
        </p>
      </div>
    </main>
  );
}