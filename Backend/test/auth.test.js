import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { cookieFrom, json, setupTestEnv, startServer } from './helpers.js';

function extractCode(msg) {
  const match = msg?.text?.match(/\b(\d{6})\b/);
  return match ? match[1] : null;
}

describe('OTP authentication and account routes', () => {
  let srv;
  let db;
  let outbox;

  before(async () => {
    setupTestEnv();
    srv = await startServer();
    ({ db } = await import('../src/db.js'));
    outbox = await import('../src/providers/outbox.js');
    outbox.clearOutbox();
  });

  after(async () => {
    await srv.close();
  });

  function expireCooldowns() {
    db.prepare('UPDATE otps SET created_at = created_at - 60000').run();
  }

  it('1. full email OTP flow, /api/me, refresh rotation, reuse detection, and DELETE /api/me', async () => {
    const req1 = await json(srv.base, '/api/auth/otp/request', {
      method: 'POST',
      body: { channel: 'email', identifier: 'Tourist@Example.com' },
    });
    assert.equal(req1.status, 200);
    assert.equal(req1.data.ok, true);
    assert.equal(req1.data.sent_to, 't***@example.com');

    const code = extractCode(outbox.lastMessage());
    assert.match(code, /^\d{6}$/);

    // Wrong code -> 400 with attempts_left 4
    const wrongCode = code === '000000' ? '111111' : '000000';
    const badVerify = await json(srv.base, '/api/auth/otp/verify', {
      method: 'POST',
      body: {
        channel: 'email',
        identifier: 'Tourist@Example.com',
        code: wrongCode,
      },
    });
    assert.equal(badVerify.status, 400);
    assert.equal(badVerify.data.error.code, 'invalid_code');
    assert.equal(badVerify.data.error.attempts_left, 4);

    // Right code -> 200, Bearer token, HttpOnly cookie tapsi_rt
    const okVerify = await json(srv.base, '/api/auth/otp/verify', {
      method: 'POST',
      body: { channel: 'email', identifier: 'Tourist@Example.com', code },
    });
    assert.equal(okVerify.status, 200);
    assert.equal(okVerify.data.token_type, 'Bearer');
    assert.ok(okVerify.data.access_token);
    const setCookies = okVerify.res.headers.getSetCookie();
    assert.ok(
      setCookies.some((c) => c.startsWith('tapsi_rt=') && /HttpOnly/i.test(c))
    );
    const cookie1 = cookieFrom(okVerify.res);
    assert.ok(cookie1);

    // Reusing the same OTP code -> 400
    const replayOtp = await json(srv.base, '/api/auth/otp/verify', {
      method: 'POST',
      body: { channel: 'email', identifier: 'Tourist@Example.com', code },
    });
    assert.equal(replayOtp.status, 400);

    // GET /api/me with Bearer token
    const meOk = await json(srv.base, '/api/me', {
      headers: { Authorization: `Bearer ${okVerify.data.access_token}` },
    });
    assert.equal(meOk.status, 200);
    assert.equal(meOk.data.identifier_masked, 't***@example.com');

    // GET /api/me without token -> 401
    const meUnauth = await json(srv.base, '/api/me');
    assert.equal(meUnauth.status, 401);

    // Refresh without X-Requested-With -> 403
    const refNoHeader = await json(srv.base, '/api/auth/refresh', {
      method: 'POST',
      headers: { Cookie: cookie1 },
    });
    assert.equal(refNoHeader.status, 403);

    // Refresh with header and cookie -> 200 and a different cookie
    const refOk = await json(srv.base, '/api/auth/refresh', {
      method: 'POST',
      headers: { Cookie: cookie1, 'X-Requested-With': 'tapsi' },
    });
    assert.equal(refOk.status, 200);
    const cookie2 = cookieFrom(refOk.res);
    assert.ok(cookie2);
    assert.notEqual(cookie2, cookie1);

    // Reusing old cookie -> 401 AND revokes family so newer cookie also fails with 401
    const reuseOld = await json(srv.base, '/api/auth/refresh', {
      method: 'POST',
      headers: { Cookie: cookie1, 'X-Requested-With': 'tapsi' },
    });
    assert.equal(reuseOld.status, 401);

    const newerRevoked = await json(srv.base, '/api/auth/refresh', {
      method: 'POST',
      headers: { Cookie: cookie2, 'X-Requested-With': 'tapsi' },
    });
    assert.equal(newerRevoked.status, 401);

    // Sign in again and DELETE /api/me -> 204, then old token gives 401
    expireCooldowns();
    const req2 = await json(srv.base, '/api/auth/otp/request', {
      method: 'POST',
      body: { channel: 'email', identifier: 'Tourist@Example.com' },
    });
    assert.equal(req2.status, 200);
    const code2 = extractCode(outbox.lastMessage());
    const ver2 = await json(srv.base, '/api/auth/otp/verify', {
      method: 'POST',
      body: {
        channel: 'email',
        identifier: 'Tourist@Example.com',
        code: code2,
      },
    });
    assert.equal(ver2.status, 200);

    const del = await json(srv.base, '/api/me', {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${ver2.data.access_token}` },
    });
    assert.equal(del.status, 204);

    const meAfterDel = await json(srv.base, '/api/me', {
      headers: { Authorization: `Bearer ${ver2.data.access_token}` },
    });
    assert.equal(meAfterDel.status, 401);
  });

  it('2. invalid email returns 400', async () => {
    const res = await json(srv.base, '/api/auth/otp/request', {
      method: 'POST',
      body: { channel: 'email', identifier: 'not-an-email' },
    });
    assert.equal(res.status, 400);
    assert.equal(res.data.error.code, 'invalid_identifier');
  });

  it('3. second request inside cooldown returns 429 with Retry-After', async () => {
    const first = await json(srv.base, '/api/auth/otp/request', {
      method: 'POST',
      body: { channel: 'email', identifier: 'cooldown@example.com' },
    });
    assert.equal(first.status, 200);

    const second = await json(srv.base, '/api/auth/otp/request', {
      method: 'POST',
      body: { channel: 'email', identifier: 'cooldown@example.com' },
    });
    assert.equal(second.status, 429);
    assert.equal(second.data.error.code, 'resend_too_soon');
    assert.ok(second.headers.get('retry-after'));
  });

  it('4. five wrong codes lock identifier so even the right code returns 429', async () => {
    const email = 'lockme@example.com';
    const req = await json(srv.base, '/api/auth/otp/request', {
      method: 'POST',
      body: { channel: 'email', identifier: email },
    });
    assert.equal(req.status, 200);

    const rightCode = extractCode(outbox.lastMessage());
    const wrongCode = rightCode === '999999' ? '888888' : '999999';

    for (let i = 1; i <= 4; i += 1) {
      const res = await json(srv.base, '/api/auth/otp/verify', {
        method: 'POST',
        body: { channel: 'email', identifier: email, code: wrongCode },
      });
      assert.equal(res.status, 400);
    }

    const fifth = await json(srv.base, '/api/auth/otp/verify', {
      method: 'POST',
      body: { channel: 'email', identifier: email, code: wrongCode },
    });
    assert.equal(fifth.status, 429);
    assert.equal(fifth.data.error.code, 'locked');

    const rightWhileLocked = await json(srv.base, '/api/auth/otp/verify', {
      method: 'POST',
      body: { channel: 'email', identifier: email, code: rightCode },
    });
    assert.equal(rightWhileLocked.status, 429);
    assert.equal(rightWhileLocked.data.error.code, 'locked');
  });

  it('5. SMS normalization, masking, and invalid number rejection', async () => {
    const ok = await json(srv.base, '/api/auth/otp/request', {
      method: 'POST',
      body: { channel: 'sms', identifier: '98765 43210' },
    });
    assert.equal(ok.status, 200);
    assert.equal(ok.data.sent_to, '+91*******210');

    const msg = outbox.lastMessage();
    assert.equal(msg.kind, 'sms');
    assert.equal(msg.to, '+919876543210');

    const bad = await json(srv.base, '/api/auth/otp/request', {
      method: 'POST',
      body: { channel: 'sms', identifier: '12345' },
    });
    assert.equal(bad.status, 400);
    assert.equal(bad.data.error.code, 'invalid_identifier');
  });

  it('6. database never stores clear-text email or phone number', () => {
    const usersDump = JSON.stringify(db.prepare('SELECT * FROM users').all());
    const otpsDump = JSON.stringify(db.prepare('SELECT * FROM otps').all());
    const combined = `${usersDump}${otpsDump}`;

    assert.equal(combined.includes('example.com'), false);
    assert.equal(combined.includes('9876543210'), false);
  });
});