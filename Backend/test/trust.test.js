import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { json, setupTestEnv, startServer } from './helpers.js';

function extractCode(msg) {
  const match = msg?.text?.match(/\b(\d{6})\b/);
  return match ? match[1] : null;
}

describe('Provider trust service and API', () => {
  let srv;
  let trust;
  let outbox;

  before(async () => {
    setupTestEnv();
    srv = await startServer();
    trust = await import('../src/services/trustService.js');
    outbox = await import('../src/providers/outbox.js');
    outbox.clearOutbox();
  });

  after(async () => {
    await srv.close();
  });

  async function signInAs(email) {
    const req = await json(srv.base, '/api/auth/otp/request', {
      method: 'POST',
      body: { channel: 'email', identifier: email },
    });
    assert.equal(req.status, 200);
    const code = extractCode(outbox.lastMessage());
    const ver = await json(srv.base, '/api/auth/otp/verify', {
      method: 'POST',
      body: { channel: 'email', identifier: email, code },
    });
    assert.equal(ver.status, 200);
    return ver.data.access_token;
  }

  it('weights sum to 1 and invalid weights throw', () => {
    const { alpha, beta, gamma, delta } = trust.DEFAULT_WEIGHTS;
    assert.ok(Math.abs(alpha + beta + gamma + delta - 1) < 1e-9);
    assert.equal(trust.validateWeights(trust.DEFAULT_WEIGHTS), true);
    assert.throws(() =>
      trust.validateWeights({ alpha: 0.5, beta: 0.5, gamma: 0.5, delta: 0 })
    );
  });

  it('computes score of known values', () => {
    // 0.4*1 + 0.2*0.5 + 0.2*0.5 + 0.2*0.5 = 0.7
    assert.ok(Math.abs(trust.score(1, 0.5, 0.5, 0.5) - 0.7) < 1e-9);
    // 0.4*0 + 0.2*1 + 0.2*0.5 + 0.2*0.25 = 0.35
    assert.ok(Math.abs(trust.score(0, 1, 0.5, 0.25) - 0.35) < 1e-9);
  });

  it('clips update() at 0 and 1', () => {
    assert.equal(trust.update(0.95, 1, 1), 1);
    assert.equal(trust.update(0.05, -1, -1), 0);
  });

  it('applies new-provider rule for valid vs invalid credential_hash', () => {
    const valid = trust.initialComponents('a'.repeat(64));
    assert.equal(valid.v, 1);
    assert.equal(valid.r, 0.5);
    assert.equal(valid.h, 0.5);
    assert.equal(valid.s, 0.5);
    assert.ok(Math.abs(valid.trust_score - 0.7) < 1e-9);

    const invalid = trust.initialComponents('not-a-hex-hash');
    assert.equal(invalid.v, 0);
    assert.equal(invalid.r, 0.5);
    assert.equal(invalid.h, 0.5);
    assert.equal(invalid.s, 0.5);
    assert.ok(Math.abs(invalid.trust_score - 0.3) < 1e-9);
  });

  it('API: create as user A, read publicly, user B rates, owner A gets 403, anonymous gets 401', async () => {
    const validHash = 'f'.repeat(64);

    // Anonymous create -> 401
    const anon = await json(srv.base, '/api/providers', {
      method: 'POST',
      body: { name: 'Anon Guide', credential_hash: validHash },
    });
    assert.equal(anon.status, 401);

    const tokenA = await signInAs('owner-a@example.com');
    const tokenB = await signInAs('rater-b@example.com');

    // Create as user A -> 201
    const created = await json(srv.base, '/api/providers', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: { name: 'Himalayan Trail Guides', credential_hash: validHash },
    });
    assert.equal(created.status, 201);
    assert.ok(created.data.provider_id);
    assert.equal(created.data.verified_on_chain, false);
    assert.deepEqual(created.data.components, {
      V: 1,
      R: 0.5,
      H: 0.5,
      S: 0.5,
    });

    const providerId = created.data.provider_id;

    // Read publicly -> 200
    const pub = await json(srv.base, `/api/providers/${providerId}/trust`);
    assert.equal(pub.status, 200);
    assert.equal(pub.data.provider_id, providerId);
    assert.equal(pub.data.verified_on_chain, false);

    // Rating by owner A -> 403
    const selfRate = await json(
      srv.base,
      `/api/providers/${providerId}/feedback`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenA}` },
        body: { delta_r: 0.2, delta_h: 0.2 },
      }
    );
    assert.equal(selfRate.status, 403);
    assert.equal(selfRate.data.error.code, 'forbidden');

    // Rating by user B -> 200 and changes score
    const rated = await json(
      srv.base,
      `/api/providers/${providerId}/feedback`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenB}` },
        body: { delta_r: 0.3, delta_h: 0.2 },
      }
    );
    assert.equal(rated.status, 200);
    assert.notEqual(rated.data.trust_score, created.data.trust_score);
    assert.ok(Math.abs(rated.data.trust_score - 0.75) < 1e-9);
    assert.ok(Math.abs(rated.data.components.R - 0.8) < 1e-9);
    assert.ok(Math.abs(rated.data.components.H - 0.7) < 1e-9);
    assert.equal(rated.data.verified_on_chain, false);
  });
});