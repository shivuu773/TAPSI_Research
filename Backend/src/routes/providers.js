import { Router } from 'express';
import { z } from 'zod';
import { AppError } from '../lib/errors.js';
import { requireAuth } from '../middleware/auth.js';
import {
  applyFeedback,
  createProvider,
  getProviderTrust,
  listProviders,
  seedInitialProviders,
} from '../services/trustService.js';

const createProviderSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    credential_hash: z
      .string()
      .regex(/^[0-9a-fA-F]{64}$/, 'credential_hash must be 64 hex characters.'),
  })
  .strict();

const feedbackSchema = z
  .object({
    delta_r: z.number().min(-1).max(1),
    delta_h: z.number().min(-1).max(1),
  })
  .strict();

export default function providerRoutes() {
  const router = Router();

  router.get('/', (_req, res, next) => {
    try {
      seedInitialProviders();
      res.json({ providers: listProviders() });
    } catch (err) {
      next(err);
    }
  });

  router.post('/', requireAuth, (req, res, next) => {
    try {
      const body = createProviderSchema.parse(req.body);
      const created = createProvider(req.user.id, body);
      res.status(201).json(created);
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id/trust', (req, res, next) => {
    try {
      const trust = getProviderTrust(req.params.id);
      if (!trust) {
        throw new AppError(404, 'not_found', 'Provider not found.');
      }
      res.json(trust);
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/feedback', requireAuth, (req, res, next) => {
    try {
      const body = feedbackSchema.parse(req.body);
      const updated = applyFeedback(req.params.id, req.user.id, body);
      res.json(updated);
    } catch (err) {
      next(err);
    }
  });

  return router;
}