import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { db } from '../db.js';
import { randomToken, sha256 } from './crypto.js';

const insertRefreshStmt = db.prepare(`
  INSERT INTO refresh_tokens (id, user_id, token_hash, expires_at, revoked, created_at)
  VALUES (?, ?, ?, ?, 0, ?)
`);

const findRefreshByHashStmt = db.prepare(`
  SELECT id, user_id, expires_at, revoked
  FROM refresh_tokens
  WHERE token_hash = ?
`);

const revokeOneStmt = db.prepare(`
  UPDATE refresh_tokens
  SET revoked = 1
  WHERE id = ? AND revoked = 0
`);

const revokeAllForUserStmt = db.prepare(`
  UPDATE refresh_tokens
  SET revoked = 1
  WHERE user_id = ?
`);

const revokeByHashStmt = db.prepare(`
  UPDATE refresh_tokens
  SET revoked = 1
  WHERE token_hash = ?
`);

export function signAccess(userId) {
  return jwt.sign({ sub: userId }, config.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: `${config.ACCESS_TTL_MIN}m`,
    issuer: 'tapsi',
  });
}

export function verifyAccess(token) {
  return jwt.verify(token, config.JWT_SECRET, {
    algorithms: ['HS256'],
    issuer: 'tapsi',
  });
}

export function issueRefresh(userId) {
  const token = randomToken();
  const now = Date.now();
  const expiresAt = now + config.REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000;

  insertRefreshStmt.run(
    crypto.randomUUID(),
    userId,
    sha256(token),
    expiresAt,
    now
  );

  return token;
}

export function rotateRefresh(token) {
  if (typeof token !== 'string' || !token) return null;

  const row = findRefreshByHashStmt.get(sha256(token));
  if (!row) return null;

  if (row.revoked === 1) {
    revokeAllForUserStmt.run(row.user_id);
    return null;
  }

  if (row.expires_at <= Date.now()) {
    return null;
  }

  const result = revokeOneStmt.run(row.id);
  if (result.changes !== 1) {
    return null;
  }

  return {
    userId: row.user_id,
    newToken: issueRefresh(row.user_id),
  };
}

export function revokeRefresh(token) {
  if (typeof token !== 'string' || !token) return;
  revokeByHashStmt.run(sha256(token));
}