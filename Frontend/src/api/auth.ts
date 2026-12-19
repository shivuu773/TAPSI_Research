import { API_URL, DATA_MODE } from '../config';
import type { Channel, User } from '../types';
import { ApiError, parseApiError } from './client';

export interface RequestOtpResponse {
  ok: true;
  sent_to: string;
  cooldown_seconds: number;
  expires_in_seconds: number;
}

export interface AuthSessionResponse {
  access_token: string;
  token_type: 'Bearer';
  expires_in: number;
  user: User;
}

export interface AuthApi {
  requestOtp(channel: Channel, identifier: string): Promise<RequestOtpResponse>;
  verifyOtp(
    channel: Channel,
    identifier: string,
    code: string
  ): Promise<AuthSessionResponse>;
  refresh(): Promise<AuthSessionResponse>;
  logout(): Promise<void>;
  me(accessToken: string): Promise<User>;
  deleteAccount(accessToken: string): Promise<void>;
}

const API_BASE = API_URL.replace(/\/+$/, '');

async function authFetch(path: string, init: RequestInit): Promise<Response> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    credentials: 'include',
  });
  if (!response.ok) {
    throw await parseApiError(response);
  }
  return response;
}

const realAuthApi: AuthApi = {
  async requestOtp(channel, identifier) {
    const res = await authFetch('/api/auth/otp/request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ channel, identifier }),
    });
    return (await res.json()) as RequestOtpResponse;
  },

  async verifyOtp(channel, identifier, code) {
    const res = await authFetch('/api/auth/otp/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ channel, identifier, code }),
    });
    return (await res.json()) as AuthSessionResponse;
  },

  async refresh() {
    const res = await authFetch('/api/auth/refresh', {
      method: 'POST',
      headers: { 'X-Requested-With': 'tapsi' },
    });
    return (await res.json()) as AuthSessionResponse;
  },

  async logout() {
    await authFetch('/api/auth/logout', {
      method: 'POST',
      headers: { 'X-Requested-With': 'tapsi' },
    });
  },

  async me(accessToken) {
    const res = await authFetch('/api/me', {
      method: 'GET',
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    return (await res.json()) as User;
  },

  async deleteAccount(accessToken) {
    await authFetch('/api/me', {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
    });
  },
};

const MOCK_DELAY_MS = 400;
const MOCK_CODE = '123456';
const MAX_ATTEMPTS = 5;
const LOCK_SECONDS = 900;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function normalizeIdentifier(channel: Channel, raw: string): string {
  const trimmed = raw.trim();
  if (channel === 'email') {
    return trimmed.toLowerCase();
  }
  const compact = trimmed.replace(/[\s-]/g, '');
  if (/^\d{10}$/.test(compact)) {
    return `+91${compact}`;
  }
  return compact;
}

function validateIdentifier(channel: Channel, normalized: string): boolean {
  if (channel === 'email') {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalized);
  }
  return /^\+91\d{10}$/.test(normalized) || /^\+[1-9]\d{6,14}$/.test(normalized);
}

function maskIdentifier(channel: Channel, normalized: string): string {
  if (channel === 'email') {
    const [local, domain] = normalized.split('@');
    const first = local ? local[0] : 'u';
    return `${first}***@${domain ?? ''}`;
  }
  if (normalized.length <= 6) {
    return '***';
  }
  const prefix = normalized.slice(0, 3);
  const suffix = normalized.slice(-3);
  const stars = '*'.repeat(Math.max(3, normalized.length - 6));
  return `${prefix}${stars}${suffix}`;
}

const failedAttempts = new Map<string, number>();
const lockedUntil = new Map<string, number>();
let mockUser: User | null = null;
let mockToken: string | null = null;

const mockAuthApi: AuthApi = {
  async requestOtp(channel, identifier) {
    await delay(MOCK_DELAY_MS);
    const normalized = normalizeIdentifier(channel, identifier);

    if (!validateIdentifier(channel, normalized)) {
      throw new ApiError(
        400,
        'invalid_identifier',
        channel === 'email'
          ? 'Please enter a valid email address.'
          : 'Please enter a valid 10-digit Indian mobile number or international number with country code.'
      );
    }

    const key = `${channel}:${normalized}`;
    const lockExpiry = lockedUntil.get(key);
    if (lockExpiry && Date.now() < lockExpiry) {
      const retryAfter = Math.max(
        1,
        Math.ceil((lockExpiry - Date.now()) / 1000)
      );
      throw new ApiError(429, 'locked', 'Too many wrong attempts.', {
        retry_after_seconds: retryAfter,
      });
    }

    return {
      ok: true,
      sent_to: maskIdentifier(channel, normalized),
      cooldown_seconds: 30,
      expires_in_seconds: 300,
    };
  },

  async verifyOtp(channel, identifier, code) {
    await delay(MOCK_DELAY_MS);
    const normalized = normalizeIdentifier(channel, identifier);
    const key = `${channel}:${normalized}`;

    const lockExpiry = lockedUntil.get(key);
    if (lockExpiry && Date.now() < lockExpiry) {
      const retryAfter = Math.max(
        1,
        Math.ceil((lockExpiry - Date.now()) / 1000)
      );
      throw new ApiError(429, 'locked', 'Too many wrong attempts.', {
        retry_after_seconds: retryAfter,
      });
    }

    if (code !== MOCK_CODE) {
      const nextCount = (failedAttempts.get(key) ?? 0) + 1;
      if (nextCount >= MAX_ATTEMPTS) {
        failedAttempts.set(key, 0);
        lockedUntil.set(key, Date.now() + LOCK_SECONDS * 1000);
        throw new ApiError(429, 'locked', 'Too many wrong attempts.', {
          retry_after_seconds: LOCK_SECONDS,
        });
      }

      failedAttempts.set(key, nextCount);
      const attemptsLeft = MAX_ATTEMPTS - nextCount;
      throw new ApiError(400, 'invalid_code', 'Wrong or expired code.', {
        attempts_left: attemptsLeft,
      });
    }

    failedAttempts.delete(key);
    lockedUntil.delete(key);

    const user: User = {
      id: `demo_${Date.now()}`,
      channel,
      identifier_masked: maskIdentifier(channel, normalized),
      created_at: new Date().toISOString(),
    };
    const token = `mock_token_${Date.now()}`;

    mockUser = user;
    mockToken = token;

    return {
      access_token: token,
      token_type: 'Bearer',
      expires_in: 900,
      user,
    };
  },

  async refresh() {
    await delay(150);
    throw new ApiError(401, 'unauthenticated', 'No active session.');
  },

  async logout() {
    await delay(150);
    mockUser = null;
    mockToken = null;
  },

  async me(accessToken) {
    await delay(150);
    if (!mockUser || !mockToken || accessToken !== mockToken) {
      throw new ApiError(401, 'unauthenticated', 'Session expired.');
    }
    return mockUser;
  },

  async deleteAccount(accessToken) {
    await delay(MOCK_DELAY_MS);
    if (!mockToken || accessToken !== mockToken) {
      throw new ApiError(401, 'unauthenticated', 'Session expired.');
    }
    mockUser = null;
    mockToken = null;
  },
};

export const authApi: AuthApi =
  DATA_MODE === 'api' ? realAuthApi : mockAuthApi;