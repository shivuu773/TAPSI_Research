import { config } from '../config.js';
import { db } from '../db.js';
import {
  generateOtp,
  idHash,
  normalizeIdentifier,
  otpHash,
  safeEqualHex,
} from '../lib/crypto.js';
import { AppError } from '../lib/errors.js';
import { sendEmail } from '../providers/email.js';
import { sendSms } from '../providers/sms.js';

const getLockStmt = db.prepare(
  'SELECT locked_until FROM otp_locks WHERE id_hash = ?'
);
const upsertLockStmt = db.prepare(`
  INSERT INTO otp_locks (id_hash, locked_until)
  VALUES (?, ?)
  ON CONFLICT(id_hash) DO UPDATE SET locked_until = excluded.locked_until
`);
const deleteLockStmt = db.prepare('DELETE FROM otp_locks WHERE id_hash = ?');

const getLatestOtpTimeStmt = db.prepare(`
  SELECT created_at
  FROM otps
  WHERE id_hash = ?
  ORDER BY id DESC
  LIMIT 1
`);

const countOtpsLastHourStmt = db.prepare(`
  SELECT COUNT(*) AS count
  FROM otps
  WHERE id_hash = ? AND created_at > ?
`);

const consumeOldOtpsStmt = db.prepare(`
  UPDATE otps
  SET consumed = 1
  WHERE id_hash = ? AND consumed = 0
`);

const insertOtpStmt = db.prepare(`
  INSERT INTO otps (id_hash, code_hash, expires_at, attempts, consumed, created_at)
  VALUES (?, ?, ?, 0, 0, ?)
`);

const deleteOtpByIdStmt = db.prepare('DELETE FROM otps WHERE id = ?');

const getActiveOtpStmt = db.prepare(`
  SELECT id, code_hash, expires_at, attempts
  FROM otps
  WHERE id_hash = ? AND consumed = 0
  ORDER BY id DESC
  LIMIT 1
`);

const incrementAttemptsStmt = db.prepare(`
  UPDATE otps
  SET attempts = attempts + 1
  WHERE id = ?
`);

const consumeOtpRaceSafeStmt = db.prepare(`
  UPDATE otps
  SET consumed = 1
  WHERE id = ? AND consumed = 0
`);

function checkLock(idh, now) {
  const lock = getLockStmt.get(idh);
  if (lock && lock.locked_until > now) {
    const retryAfter = Math.max(1, Math.ceil((lock.locked_until - now) / 1000));
    throw new AppError(
      429,
      'locked',
      'Too many wrong attempts. Please try again later.',
      { retry_after_seconds: retryAfter }
    );
  }
}

export async function requestOtp(channel, identifier) {
  const normalized = normalizeIdentifier(channel, identifier);
  const idh = idHash(channel, normalized);
  const now = Date.now();

  checkLock(idh, now);

  const latest = getLatestOtpTimeStmt.get(idh);
  if (latest) {
    const cooldownMs = config.OTP_RESEND_SEC * 1000;
    const elapsed = now - latest.created_at;
    if (elapsed < cooldownMs) {
      const retryAfter = Math.max(1, Math.ceil((cooldownMs - elapsed) / 1000));
      throw new AppError(
        429,
        'resend_too_soon',
        'Please wait before requesting another code.',
        { retry_after_seconds: retryAfter }
      );
    }
  }

  const oneHourAgo = now - 60 * 60 * 1000;
  const hourly = countOtpsLastHourStmt.get(idh, oneHourAgo);
  if (hourly.count >= config.OTP_MAX_PER_HOUR) {
    throw new AppError(
      429,
      'hourly_limit',
      'Too many code requests. Please try again later.',
      { retry_after_seconds: 3600 }
    );
  }

  const code = generateOtp();
  const codeHashed = otpHash(idh, code);
  const expiresInSeconds = config.OTP_TTL_MIN * 60;
  const expiresAt = now + expiresInSeconds * 1000;

  const insertResult = db.transaction(() => {
    consumeOldOtpsStmt.run(idh);
    return insertOtpStmt.run(idh, codeHashed, expiresAt, now);
  })();

  const otpId = insertResult.lastInsertRowid;
  const text = `Your TAPSI code is ${code}. It expires in ${config.OTP_TTL_MIN} minutes. Never share it with anyone.`;

  try {
    if (channel === 'sms') {
      await sendSms(normalized, text);
    } else {
      await sendEmail(normalized, 'Your TAPSI sign-in code', text);
    }
  } catch {
    deleteOtpByIdStmt.run(otpId);
    throw new AppError(
      502,
      'delivery_failed',
      'We could not send the code. Please try again.'
    );
  }

  return {
    normalized,
    idh,
    cooldown_seconds: config.OTP_RESEND_SEC,
    expires_in_seconds: expiresInSeconds,
  };
}

export function verifyOtp(channel, identifier, code) {
  const normalized = normalizeIdentifier(channel, identifier);
  const idh = idHash(channel, normalized);
  const now = Date.now();

  checkLock(idh, now);

  const row = getActiveOtpStmt.get(idh);
  if (!row || row.expires_at <= now) {
    throw new AppError(400, 'invalid_code', 'Invalid or expired code.');
  }

  incrementAttemptsStmt.run(row.id);
  const attemptsUsed = row.attempts + 1;

  const expected = otpHash(idh, code);
  if (!safeEqualHex(row.code_hash, expected)) {
    if (attemptsUsed >= config.OTP_MAX_ATTEMPTS) {
      consumeOtpRaceSafeStmt.run(row.id);
      const lockSeconds = config.OTP_LOCK_MIN * 60;
      upsertLockStmt.run(idh, now + lockSeconds * 1000);
      throw new AppError(
        429,
        'locked',
        'Too many wrong attempts. Please try again later.',
        { retry_after_seconds: lockSeconds }
      );
    }

    throw new AppError(400, 'invalid_code', 'Invalid or expired code.', {
      attempts_left: config.OTP_MAX_ATTEMPTS - attemptsUsed,
    });
  }

  const consumed = consumeOtpRaceSafeStmt.run(row.id);
  if (consumed.changes !== 1) {
    throw new AppError(400, 'invalid_code', 'Invalid or expired code.');
  }

  deleteLockStmt.run(idh);

  return { normalized, idh };
}