import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import { setupTestEnv } from './helpers.js';

describe('Crypto helpers', () => {
  let cryptoLib;

  before(async () => {
    setupTestEnv();
    cryptoLib = await import('../src/lib/crypto.js');
  });

  it('encrypt/decrypt round trip, random IV, and rejects tampering', () => {
    const plain = '+919876543210';
    const enc1 = cryptoLib.encrypt(plain);
    const enc2 = cryptoLib.encrypt(plain);

    assert.notEqual(enc1, enc2);
    assert.equal(cryptoLib.decrypt(enc1), plain);
    assert.equal(cryptoLib.decrypt(enc2), plain);

    const parts = enc1.split('.');
    assert.equal(parts.length, 4);
    assert.equal(parts[0], 'v1');

    const tampered = `${parts[0]}.${parts[1]}.${parts[2]}.${parts[3].slice(0, -1)}${parts[3].endsWith('A') ? 'B' : 'A'}`;
    assert.throws(() => cryptoLib.decrypt(tampered));
    assert.throws(() => cryptoLib.decrypt('bad-format'));
  });

  it('normalizeIdentifier handles valid and invalid SMS/email inputs', () => {
    assert.equal(
      cryptoLib.normalizeIdentifier('sms', '098765-43210'),
      '+919876543210'
    );
    assert.equal(
      cryptoLib.normalizeIdentifier('sms', '+44 7911 123456'),
      '+447911123456'
    );
    assert.equal(
      cryptoLib.normalizeIdentifier('email', '  A@B.com '),
      'a@b.com'
    );

    assert.throws(
      () => cryptoLib.normalizeIdentifier('sms', 'abc'),
      (err) => err.status === 400 && err.code === 'invalid_identifier'
    );
    assert.throws(
      () => cryptoLib.normalizeIdentifier('email', 'abc'),
      (err) => err.status === 400 && err.code === 'invalid_identifier'
    );
  });

  it('generateOtp always returns 6 digits over 200 runs', () => {
    for (let i = 0; i < 200; i += 1) {
      const code = cryptoLib.generateOtp();
      assert.match(code, /^\d{6}$/);
    }
  });

  it('otpHash equality and inequality via safeEqualHex', () => {
    const idh = cryptoLib.idHash('email', 'a@b.com');
    const h1 = cryptoLib.otpHash(idh, '123456');
    const h2 = cryptoLib.otpHash(idh, '123456');
    const h3 = cryptoLib.otpHash(idh, '654321');

    assert.equal(cryptoLib.safeEqualHex(h1, h2), true);
    assert.equal(cryptoLib.safeEqualHex(h1, h3), false);
    assert.equal(cryptoLib.safeEqualHex(h1, 'short'), false);
  });

  it('mask formats email and phone numbers', () => {
    assert.equal(cryptoLib.mask('email', 'tourist@example.com'), 't***@example.com');
    assert.equal(cryptoLib.mask('sms', '+919876543210'), '+91*******210');
  });
});