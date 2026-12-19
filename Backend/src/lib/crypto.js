import crypto from 'node:crypto';
import { config } from '../config.js';
import { AppError } from './errors.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const E164_RE = /^\+[1-9]\d{7,14}$/;
const ENC_KEY = Buffer.from(config.DATA_ENC_KEY, 'hex');

export function normalizeIdentifier(channel, raw) {
  if (typeof raw !== 'string') {
    throw new AppError(
      400,
      'invalid_identifier',
      channel === 'email'
        ? 'Enter a valid email address.'
        : 'Enter a valid mobile number.'
    );
  }

  if (channel === 'email') {
    const normalized = raw.trim().toLowerCase();
    if (normalized.length > 254 || !EMAIL_RE.test(normalized)) {
      throw new AppError(
        400,
        'invalid_identifier',
        'Enter a valid email address.'
      );
    }
    return normalized;
  }

  if (channel === 'sms') {
    let cleaned = raw.replace(/[\s\-().]/g, '');
    if (cleaned.startsWith('00')) {
      cleaned = `+${cleaned.slice(2)}`;
    }
    if (!cleaned.startsWith('+')) {
      cleaned = `${config.DEFAULT_COUNTRY_CODE}${cleaned.replace(/^0+/, '')}`;
    }
    if (!E164_RE.test(cleaned)) {
      throw new AppError(
        400,
        'invalid_identifier',
        'Enter a valid mobile number.'
      );
    }
    return cleaned;
  }

  throw new AppError(400, 'invalid_identifier', 'Unsupported channel.');
}

export function idHash(channel, normalized) {
  return crypto
    .createHmac('sha256', config.ID_PEPPER)
    .update(`${channel}:${normalized}`)
    .digest('hex');
}

export function generateOtp() {
  return String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
}

export function otpHash(idh, code) {
  return crypto
    .createHmac('sha256', config.OTP_PEPPER)
    .update(`${idh}:${code}`)
    .digest('hex');
}

export function safeEqualHex(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  if (a.length !== b.length || a.length === 0 || a.length % 2 !== 0) {
    return false;
  }
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function sha256(text) {
  return crypto.createHash('sha256').update(text).digest('hex');
}

export function randomToken() {
  return crypto.randomBytes(32).toString('base64url');
}

export function encrypt(plain) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', ENC_KEY, iv);
  const ciphertext = Buffer.concat([
    cipher.update(String(plain), 'utf8'),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return `v1.${iv.toString('base64url')}.${authTag.toString('base64url')}.${ciphertext.toString('base64url')}`;
}

export function decrypt(payload) {
  if (typeof payload !== 'string') {
    throw new Error('Invalid encrypted payload.');
  }
  const parts = payload.split('.');
  if (parts.length !== 4 || parts[0] !== 'v1') {
    throw new Error('Invalid encrypted payload format.');
  }

  const iv = Buffer.from(parts[1], 'base64url');
  const authTag = Buffer.from(parts[2], 'base64url');
  const ciphertext = Buffer.from(parts[3], 'base64url');

  if (iv.length !== 12 || authTag.length !== 16) {
    throw new Error('Invalid encrypted payload parameters.');
  }

  const decipher = crypto.createDecipheriv('aes-256-gcm', ENC_KEY, iv);
  decipher.setAuthTag(authTag);
  const plain = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return plain.toString('utf8');
}

export function mask(channel, normalized) {
  if (channel === 'email') {
    const [local, domain] = normalized.split('@');
    return `${local[0]}***@${domain}`;
  }

  if (normalized.length <= 6) {
    return '***';
  }
  const prefix = normalized.slice(0, 3);
  const suffix = normalized.slice(-3);
  const stars = '*'.repeat(normalized.length - 6);
  return `${prefix}${stars}${suffix}`;
}