import crypto from 'node:crypto';
import { isTest } from '../config.js';

export function requestLogger(req, res, next) {
  const start = Date.now();
  req.id = crypto.randomUUID();
  res.setHeader('X-Request-Id', req.id);

  res.on('finish', () => {
    if (isTest) return;
    const entry = {
      t: new Date().toISOString(),
      id: req.id,
      method: req.method,
      path: req.path,
      status: res.statusCode,
      ms: Date.now() - start,
    };
    console.log(JSON.stringify(entry));
  });

  next();
}

export function logError(err, req) {
  if (isTest) return;
  const entry = {
    t: new Date().toISOString(),
    id: req?.id ?? null,
    level: 'error',
    path: req?.path ?? null,
    error: err instanceof Error ? err.message : String(err),
  };
  console.error(JSON.stringify(entry));
}