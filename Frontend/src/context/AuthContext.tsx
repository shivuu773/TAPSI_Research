import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { authApi, type AuthSessionResponse } from '../api/auth';
import { ApiError } from '../api/client';
import type { Channel, User } from '../types';
import {
  AuthContext,
  type AuthContextValue,
  type AuthStatus,
} from './authContextObject';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');

  const tokenRef = useRef<string | null>(null);
  const refreshTimerRef = useRef<number | null>(null);

  const clearRefreshTimer = useCallback(() => {
    if (refreshTimerRef.current !== null) {
      window.clearTimeout(refreshTimerRef.current);
      refreshTimerRef.current = null;
    }
  }, []);

  const clearSession = useCallback(() => {
    clearRefreshTimer();
    tokenRef.current = null;
    setUser(null);
    setAccessToken(null);
    setStatus('signedOut');
  }, [clearRefreshTimer]);

  const applySessionRef = useRef<(session: AuthSessionResponse) => void>(
    () => {}
  );

  const scheduleSilentRefresh = useCallback(
    (expiresInSeconds: number) => {
      clearRefreshTimer();
      const delayMs = Math.max(10_000, (expiresInSeconds - 60) * 1000);

      refreshTimerRef.current = window.setTimeout(() => {
        authApi
          .refresh()
          .then((session) => {
            applySessionRef.current(session);
          })
          .catch(() => {
            clearSession();
          });
      }, delayMs);
    },
    [clearRefreshTimer, clearSession]
  );

  const applySession = useCallback(
    (session: AuthSessionResponse) => {
      tokenRef.current = session.access_token;
      setUser(session.user);
      setAccessToken(session.access_token);
      setStatus('signedIn');
      scheduleSilentRefresh(session.expires_in);
    },
    [scheduleSilentRefresh]
  );

  applySessionRef.current = applySession;

  useEffect(() => {
    let cancelled = false;

    authApi
      .refresh()
      .then((session) => {
        if (cancelled) return;
        applySession(session);
      })
      .catch(() => {
        if (cancelled) return;
        clearSession();
      });

    return () => {
      cancelled = true;
      clearRefreshTimer();
    };
  }, [applySession, clearSession, clearRefreshTimer]);

  const runWithTokenRetry = useCallback(
    async <T,>(fn: (token: string) => Promise<T>): Promise<T> => {
      const currentToken = tokenRef.current;
      if (!currentToken) {
        clearSession();
        throw new ApiError(401, 'unauthenticated', 'Not signed in.');
      }

      try {
        return await fn(currentToken);
      } catch (err: unknown) {
        if (!(err instanceof ApiError) || err.status !== 401) {
          throw err;
        }

        try {
          const refreshed = await authApi.refresh();
          applySession(refreshed);
          return await fn(refreshed.access_token);
        } catch (retryErr: unknown) {
          clearSession();
          throw retryErr;
        }
      }
    },
    [applySession, clearSession]
  );

  const requestOtp = useCallback(
    (channel: Channel, identifier: string) =>
      authApi.requestOtp(channel, identifier),
    []
  );

  const verifyOtp = useCallback(
    async (channel: Channel, identifier: string, code: string) => {
      const session = await authApi.verifyOtp(channel, identifier, code);
      applySession(session);
      return session;
    },
    [applySession]
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const deleteAccount = useCallback(async () => {
    await runWithTokenRetry((token) => authApi.deleteAccount(token));
    clearSession();
  }, [runWithTokenRetry, clearSession]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      status,
      accessToken,
      requestOtp,
      verifyOtp,
      logout,
      deleteAccount,
    }),
    [user, status, accessToken, requestOtp, verifyOtp, logout, deleteAccount]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}