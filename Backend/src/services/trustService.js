import crypto from 'node:crypto';
import { db } from '../db.js';
import { AppError } from '../lib/errors.js';

export const DEFAULT_WEIGHTS = Object.freeze({
  alpha: 0.4,
  beta: 0.2,
  gamma: 0.2,
  delta: 0.2,
});

const HEX64_RE = /^[0-9a-fA-F]{64}$/;

const insertProviderStmt = db.prepare(`
  INSERT INTO providers (
    id, owner_user_id, name, credential_hash,
    v, r, h, s, trust_score, created_at, updated_at
  )
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const findProviderByIdStmt = db.prepare(`
  SELECT id, owner_user_id, name, credential_hash, v, r, h, s, trust_score, created_at, updated_at
  FROM providers
  WHERE id = ?
`);

const listProvidersStmt = db.prepare(`
  SELECT id, name, credential_hash, v, r, h, s, trust_score, created_at, updated_at
  FROM providers
  ORDER BY trust_score DESC, created_at DESC
`);

const updateProviderTrustStmt = db.prepare(`
  UPDATE providers
  SET r = ?, h = ?, trust_score = ?, updated_at = ?
  WHERE id = ?
`);

function clamp01(value) {
  return Math.min(1, Math.max(0, value));
}

export function validateWeights(weights = DEFAULT_WEIGHTS) {
  const { alpha, beta, gamma, delta } = weights;
  const vals = [alpha, beta, gamma, delta];
  if (vals.some((w) => typeof w !== 'number' || !Number.isFinite(w) || w < 0)) {
    throw new Error('Trust weights must be finite non-negative numbers.');
  }
  const sum = alpha + beta + gamma + delta;
  if (Math.abs(sum - 1) > 1e-9) {
    throw new Error(`Trust weights must sum to 1 (got ${sum}).`);
  }
  return true;
}

export function score(v, r, h, s, weights = DEFAULT_WEIGHTS) {
  validateWeights(weights);
  return (
    weights.alpha * v +
    weights.beta * r +
    weights.gamma * h +
    weights.delta * s
  );
}

export function update(previous, deltaR, deltaH, lambda = 0.1) {
  return clamp01(previous + lambda * (deltaR + deltaH));
}

export function initialComponents(credentialHash) {
  const v = typeof credentialHash === 'string' && HEX64_RE.test(credentialHash) ? 1 : 0;
  const r = 0.5;
  const h = 0.5;
  const s = 0.5;
  return {
    v,
    r,
    h,
    s,
    trust_score: score(v, r, h, s),
  };
}

function toTrustResponse(row) {
  return {
    provider_id: row.id,
    trust_score: row.trust_score,
    components: {
      V: row.v,
      R: row.r,
      H: row.h,
      S: row.s,
    },
    verified_on_chain: false,
  };
}

const DEFAULT_PROVIDERS = [
  {
    provider_id: 'default-1',
    name: 'Himalayan Trail Guides Co.',
    trust_score: score(0.96, 0.88, 0.90, 0.90),
    components: { V: 0.96, R: 0.88, H: 0.90, S: 0.90 },
    verified: true,
    verified_on_chain: false,
  },
  {
    provider_id: 'default-2',
    name: 'Heritage Walks Rajasthan',
    trust_score: score(0.90, 0.79, 0.81, 0.78),
    components: { V: 0.90, R: 0.79, H: 0.81, S: 0.78 },
    verified: true,
    verified_on_chain: false,
  },
  {
    provider_id: 'default-3',
    name: 'Coastal Backwaters Boatmen',
    trust_score: score(0.50, 0.68, 0.66, 0.72),
    components: { V: 0.50, R: 0.68, H: 0.66, S: 0.72 },
    verified: false,
    verified_on_chain: false,
  },
];

export function createProvider(ownerUserId, { name, credential_hash }) {
  const id = crypto.randomUUID();
  const now = Date.now();
  const init = initialComponents(credential_hash);

  insertProviderStmt.run(
    id,
    ownerUserId,
    name,
    credential_hash,
    init.v,
    init.r,
    init.h,
    init.s,
    init.trust_score,
    now,
    now
  );

  return toTrustResponse({
    id,
    v: init.v,
    r: init.r,
    h: init.h,
    s: init.s,
    trust_score: init.trust_score,
  });
}

export function getProviderTrust(providerId) {
  const row = findProviderByIdStmt.get(providerId);
  if (!row) return null;
  return toTrustResponse(row);
}

export function listProviders() {
  const rows = listProvidersStmt.all();
  if (rows.length === 0) return DEFAULT_PROVIDERS;

  return rows.map((row) => ({
    provider_id: row.id,
    name: row.name,
    trust_score: row.trust_score,
    components: {
      V: row.v,
      R: row.r,
      H: row.h,
      S: row.s,
    },
    verified: Boolean(row.v >= 0.8),
    verified_on_chain: false,
  }));
}

export function seedInitialProviders() {
  // No DB insert needed; listProviders() serves defaults until real providers are added.
}

export function applyFeedback(providerId, raterUserId, { delta_r, delta_h }) {
  const row = findProviderByIdStmt.get(providerId);
  if (!row) {
    throw new AppError(404, 'not_found', 'Provider not found.');
  }

  if (row.owner_user_id === raterUserId) {
    throw new AppError(
      403,
      'forbidden',
      'Provider owners cannot rate their own provider.'
    );
  }

  const nextR = clamp01(row.r + delta_r);
  const nextH = clamp01(row.h + delta_h);
  const nextScore = update(row.trust_score, delta_r, delta_h);
  const now = Date.now();

  updateProviderTrustStmt.run(nextR, nextH, nextScore, now, row.id);

  return toTrustResponse({
    id: row.id,
    v: row.v,
    r: nextR,
    h: nextH,
    s: row.s,
    trust_score: nextScore,
  });
}