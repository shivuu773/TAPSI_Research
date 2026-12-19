import crypto from 'node:crypto';
import { db } from '../db.js';
import { decrypt, encrypt, mask } from '../lib/crypto.js';

const findByIdHashStmt = db.prepare(`
  SELECT id, id_hash, channel, id_enc, created_at, last_login_at
  FROM users
  WHERE id_hash = ?
`);

const findByIdStmt = db.prepare(`
  SELECT id, id_hash, channel, id_enc, created_at, last_login_at
  FROM users
  WHERE id = ?
`);

const insertUserStmt = db.prepare(`
  INSERT INTO users (id, id_hash, channel, id_enc, created_at, last_login_at)
  VALUES (?, ?, ?, ?, ?, ?)
`);

const updateLastLoginStmt = db.prepare(`
  UPDATE users
  SET last_login_at = ?
  WHERE id = ?
`);

const deleteOtpsByIdHashStmt = db.prepare(
  'DELETE FROM otps WHERE id_hash = ?'
);
const deleteLockByIdHashStmt = db.prepare(
  'DELETE FROM otp_locks WHERE id_hash = ?'
);
const deleteUserByIdStmt = db.prepare('DELETE FROM users WHERE id = ?');

export function findOrCreateUser(channel, idh, normalized) {
  const now = Date.now();
  const existing = findByIdHashStmt.get(idh);

  if (existing) {
    updateLastLoginStmt.run(now, existing.id);
    return { ...existing, last_login_at: now };
  }

  const id = crypto.randomUUID();
  const idEnc = encrypt(normalized);
  insertUserStmt.run(id, idh, channel, idEnc, now, now);

  return {
    id,
    id_hash: idh,
    channel,
    id_enc: idEnc,
    created_at: now,
    last_login_at: now,
  };
}

export function getUser(id) {
  return findByIdStmt.get(id) ?? null;
}

export function publicUser(user) {
  const normalized = decrypt(user.id_enc);
  return {
    id: user.id,
    channel: user.channel,
    identifier_masked: mask(user.channel, normalized),
    created_at: new Date(user.created_at).toISOString(),
  };
}

export function deleteUser(id) {
  const user = getUser(id);
  if (!user) return;

  db.transaction(() => {
    deleteOtpsByIdHashStmt.run(user.id_hash);
    deleteLockByIdHashStmt.run(user.id_hash);
    deleteUserByIdStmt.run(user.id);
  })();
}