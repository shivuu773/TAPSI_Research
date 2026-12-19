import { ZodError } from 'zod';
import { AppError } from '../lib/errors.js';
import { logError } from '../lib/logger.js';

export function notFound(_req, res) {
  res.status(404).json({
    error: {
      code: 'not_found',
      message: 'Route not found.',
    },
  });
}

export function errorHandler(err, req, res, _next) {
  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    res.status(400).json({
      error: {
        code: 'validation_error',
        message: 'Invalid request parameters.',
        details,
      },
    });
    return;
  }

  if (err instanceof AppError) {
    if (
      err.extra &&
      err.extra.retry_after_seconds !== undefined &&
      err.extra.retry_after_seconds !== null
    ) {
      res.setHeader('Retry-After', String(err.extra.retry_after_seconds));
    }
    res.status(err.status).json({
      error: {
        code: err.code,
        message: err.message,
        ...err.extra,
      },
    });
    return;
  }

  if (err?.type === 'entity.too.large') {
    res.status(413).json({
      error: {
        code: 'too_large',
        message: 'Request body is too large.',
      },
    });
    return;
  }

  if (err?.type === 'entity.parse.failed') {
    res.status(400).json({
      error: {
        code: 'bad_json',
        message: 'Invalid JSON in request body.',
      },
    });
    return;
  }

  logError(err, req);
  res.status(500).json({
    error: {
      code: 'server_error',
      message: 'An unexpected error occurred.',
    },
  });
}