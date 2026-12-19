import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_DATA_DIR = path.resolve(__dirname, '../data');

export function setupTestEnv(extra = {}) {
  process.env.NODE_ENV = 'test';
  process.env.DB_PATH = ':memory:';
  process.env.DATA_DIR = DEFAULT_DATA_DIR;
  process.env.JWT_SECRET = 'j'.repeat(40);
  process.env.ID_PEPPER = 'i'.repeat(40);
  process.env.OTP_PEPPER = 'o'.repeat(40);
  process.env.DATA_ENC_KEY = 'a'.repeat(64);
  process.env.OTP_RESEND_SEC = '30';
  process.env.OTP_MAX_ATTEMPTS = '5';

  for (const [k, v] of Object.entries(extra)) {
    process.env[k] = String(v);
  }
}

export async function startServer() {
  const { createApp } = await import('../src/app.js');
  const app = createApp();

  const server = await new Promise((resolve, reject) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
    s.on('error', reject);
  });

  const addr = server.address();
  const base = `http://127.0.0.1:${addr.port}`;

  const close = () =>
    new Promise((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });

  return { base, close };
}

export async function json(base, reqPath, { method = 'GET', body, headers = {} } = {}) {
  const init = {
    method,
    headers: {
      Accept: 'application/json',
      ...headers,
    },
  };

  if (body !== undefined) {
    init.headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }

  const res = await fetch(`${base}${reqPath}`, init);
  let data = null;
  const text = await res.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }
  return { status: res.status, headers: res.headers, data, res };
}

export function cookieFrom(res) {
  const setCookies = res.headers.getSetCookie?.() ?? [];
  for (const cookie of setCookies) {
    const pair = cookie.split(';')[0]?.trim();
    if (pair && pair.startsWith('tapsi_rt=')) {
      return pair;
    }
  }
  return null;
}