import { Router } from 'express';
import { z } from 'zod';
import { config, isProd } from '../config.js';
import { mask } from '../lib/crypto.js';
import { AppError } from '../lib/errors.js';
import {
  issueRefresh,
  revokeRefresh,
  rotateRefresh,
  signAccess,
} from '../lib/tokens.js';
import { requireCustomHeader } from '../middleware/auth.js';
import {
  otpRequestLimiter,
  otpVerifyLimiter,
} from '../middleware/rateLimits.js';
import { requestOtp, verifyOtp } from '../services/otpService.js';
import {
  findOrCreateUser,
  getUser,
  publicUser,
} from '../services/userService.js';

export const REFRESH_COOKIE_NAME = 'tapsi_rt';

// COOKIE_SAMESITE=lax works when the frontend and API share the same site
// (including http://localhost:5173 and http://localhost:8000 in development).
// Set COOKIE_SAMESITE=none only when the frontend and API are hosted on
// different sites (e.g. app.example.com and api.otherdomain.com); browsers
// require Secure=true and HTTPS on both origins whenever SameSite=None is used.
export function refreshCookieBaseOptions() {
  return {
    httpOnly: true,
    secure: isProd || config.COOKIE_SAMESITE === 'none',
    sameSite: config.COOKIE_SAMESITE,
    path: '/api/auth',
  };
}

export function setRefreshCookie(res, token) {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    ...refreshCookieBaseOptions(),
    maxAge: config.REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000,
  });
}

export function clearRefreshCookie(res) {
  res.clearCookie(REFRESH_COOKIE_NAME, refreshCookieBaseOptions());
}

function sessionJson(user) {
  return {
    access_token: signAccess(user.id),
    token_type: 'Bearer',
    expires_in: config.ACCESS_TTL_MIN * 60,
    user: publicUser(user),
  };
}

const requestOtpSchema = z
  .object({
    channel: z.enum(['sms', 'email']),
    identifier: z.string().min(3).max(254),
  })
  .strict();

const verifyOtpSchema = requestOtpSchema
  .extend({
    code: z.string().regex(/^\d{6}$/, 'Code must be 6 digits.'),
  })
  .strict();

export default function authRoutes() {
  const router = Router();

  router.post('/otp/request', otpRequestLimiter, async (req, res, next) => {
    try {
      const { channel, identifier } = requestOtpSchema.parse(req.body);
      const result = await requestOtp(channel, identifier);
      res.json({
        ok: true,
        sent_to: mask(channel, result.normalized),
        cooldown_seconds: result.cooldown_seconds,
        expires_in_seconds: result.expires_in_seconds,
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/otp/verify', otpVerifyLimiter, (req, res, next) => {
    try {
      const { channel, identifier, code } = verifyOtpSchema.parse(req.body);
      const { normalized, idh } = verifyOtp(channel, identifier, code);
      const user = findOrCreateUser(channel, idh, normalized);
      const refreshToken = issueRefresh(user.id);
      setRefreshCookie(res, refreshToken);
      res.json(sessionJson(user));
    } catch (err) {
      next(err);
    }
  });

  router.post('/refresh', requireCustomHeader, (req, res, next) => {
    try {
      const token = req.cookies?.[REFRESH_COOKIE_NAME];
      const rotated = rotateRefresh(token);
      if (!rotated) {
        clearRefreshCookie(res);
        throw new AppError(401, 'unauthorized', 'Invalid or expired session.');
      }

      const user = getUser(rotated.userId);
      if (!user) {
        clearRefreshCookie(res);
        throw new AppError(401, 'unauthorized', 'Invalid or expired session.');
      }

      setRefreshCookie(res, rotated.newToken);
      res.json(sessionJson(user));
    } catch (err) {
      next(err);
    }
  });

  router.post('/logout', requireCustomHeader, (req, res) => {
    const token = req.cookies?.[REFRESH_COOKIE_NAME];
    if (token) {
      revokeRefresh(token);
    }
    clearRefreshCookie(res);
    res.status(204).end();
  });

  return router;
}