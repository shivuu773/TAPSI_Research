import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { json, setupTestEnv, startServer } from './helpers.js';

describe('Public data API', () => {
  let srv;

  before(async () => {
    setupTestEnv();
    srv = await startServer();
  });

  after(async () => {
    await srv.close();
  });

  it('GET /api/health returns ok and sample_data boolean', async () => {
    const { status, data } = await json(srv.base, '/api/health');
    assert.equal(status, 200);
    assert.equal(data.status, 'ok');
    assert.equal(typeof data.sample_data, 'boolean');
  });

  it('GET /api/meta returns threshold and years', async () => {
    const { status, data } = await json(srv.base, '/api/meta');
    assert.equal(status, 200);
    assert.equal(typeof data.threshold, 'number');
    assert.ok(Array.isArray(data.years));
    assert.ok(data.years.includes(2021));
  });

  it('GET /api/locations lists locations and filters by state', async () => {
    const all = await json(srv.base, '/api/locations');
    assert.equal(all.status, 200);
    assert.ok(Array.isArray(all.data));
    assert.ok(all.data.length > 0);

    const sampleState = all.data[0].state;
    const filtered = await json(
      srv.base,
      `/api/locations?state=${encodeURIComponent(sampleState)}`
    );
    assert.equal(filtered.status, 200);
    assert.ok(filtered.data.length > 0);
    assert.ok(filtered.data.every((loc) => loc.state === sampleState));
  });

  it('GET /api/locations/:id returns location and 404 for L999', async () => {
    const ok = await json(srv.base, '/api/locations/L001');
    assert.equal(ok.status, 200);
    assert.equal(ok.data.location_id, 'L001');

    const missing = await json(srv.base, '/api/locations/L999');
    assert.equal(missing.status, 404);
    assert.equal(missing.data.error.code, 'not_found');
  });

  it('GET /api/risk/map returns scores between 0 and 1 for month 7', async () => {
    const { status, data } = await json(srv.base, '/api/risk/map?month=7');
    assert.equal(status, 200);
    assert.ok(Array.isArray(data));
    assert.ok(data.length > 0);
    for (const pt of data) {
      assert.ok(pt.risk_score >= 0 && pt.risk_score <= 1);
      assert.ok(pt.label === 'Safe' || pt.label === 'Unsafe');
    }
  });

  it('GET /api/risk returns average and specific year 2021 detail', async () => {
    const avg = await json(srv.base, '/api/risk?location_id=L001&month=7');
    assert.equal(avg.status, 200);
    assert.equal(avg.data.year, null);
    assert.match(avg.data.disclaimer, /not a prediction/i);
    assert.equal(typeof avg.data.inputs.rainfall_mm, 'number');

    const y2021 = await json(
      srv.base,
      '/api/risk?location_id=L001&month=7&year=2021'
    );
    assert.equal(y2021.status, 200);
    assert.equal(y2021.data.year, 2021);
    assert.match(y2021.data.disclaimer, /not a prediction/i);
    assert.equal(typeof y2021.data.inputs.temperature_c, 'number');
  });

  it('returns 400 validation_error for invalid queries', async () => {
    for (const path of [
      '/api/risk/map?month=13',
      '/api/risk/map?month=abc',
      '/api/risk/map?month=7&year=1999',
      '/api/risk?month=7',
    ]) {
      const res = await json(srv.base, path);
      assert.equal(res.status, 400);
      assert.equal(res.data.error.code, 'validation_error');
    }
  });

  it('GET /api/explain/importance returns items sorted descending', async () => {
    const { status, headers, data } = await json(
      srv.base,
      '/api/explain/importance'
    );
    assert.equal(status, 200);
    assert.ok(headers.get('x-importance-note'));
    assert.ok(Array.isArray(data));
    for (let i = 1; i < data.length; i += 1) {
      assert.ok(data[i - 1].value >= data[i].value);
    }
  });

  it('unknown route returns 404 with code not_found', async () => {
    const { status, data } = await json(srv.base, '/api/does-not-exist');
    assert.equal(status, 404);
    assert.equal(data.error.code, 'not_found');
  });
});