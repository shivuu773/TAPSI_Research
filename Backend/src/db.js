import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { config } from './config.js';

const dbPath =
  config.DB_PATH === ':memory:' ? ':memory:' : path.resolve(config.DB_PATH);

if (dbPath !== ':memory:') {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
}

export const db = new Database(dbPath);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    id_hash TEXT NOT NULL UNIQUE,
    channel TEXT NOT NULL CHECK(channel IN ('sms','email')),
    id_enc TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    last_login_at INTEGER
  );

  CREATE TABLE IF NOT EXISTS otps (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    id_hash TEXT NOT NULL,
    code_hash TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    consumed INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_otps_id_hash_created_at
    ON otps (id_hash, created_at);

  CREATE TABLE IF NOT EXISTS otp_locks (
    id_hash TEXT PRIMARY KEY,
    locked_until INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS refresh_tokens (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at INTEGER NOT NULL,
    revoked INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS providers (
    id TEXT PRIMARY KEY,
    owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    credential_hash TEXT NOT NULL,
    v REAL NOT NULL,
    r REAL NOT NULL,
    h REAL NOT NULL,
    s REAL NOT NULL,
    trust_score REAL NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
`);

const deleteOldOtps = db.prepare('DELETE FROM otps WHERE expires_at < ?');
const deleteExpiredLocks = db.prepare(
  'DELETE FROM otp_locks WHERE locked_until < ?'
);
const deleteExpiredRefresh = db.prepare(
  'DELETE FROM refresh_tokens WHERE expires_at < ?'
);

export function cleanup() {
  const now = Date.now();
  const oneDayAgo = now - 24 * 60 * 60 * 1000;

  deleteOldOtps.run(oneDayAgo);
  deleteExpiredLocks.run(now);
  deleteExpiredRefresh.run(now);
}