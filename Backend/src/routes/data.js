import { Router } from 'express';
import { z } from 'zod';
import { AppError } from '../lib/errors.js';

const locationIdSchema = z
  .string()
  .regex(/^L\d{3,5}$/, 'Invalid location_id format.');

const locationsQuerySchema = z.object({
  state: z.string().trim().max(80).optional(),
  place_type: z.string().trim().max(80).optional(),
});

const riskMapQuerySchema = z.object({
  month: z.coerce.number().int().min(1).max(12),
  year: z.coerce.number().int().optional(),
});

const riskQuerySchema = z.object({
  location_id: locationIdSchema,
  month: z.coerce.number().int().min(1).max(12),
  year: z.coerce.number().int().optional(),
});

export default function dataRoutes(data) {
  const router = Router();

  router.get('/meta', (_req, res) => {
    res.json(data.meta);
  });

  router.get('/locations', (req, res, next) => {
    try {
      const query = locationsQuerySchema.parse(req.query);
      const list = data.listLocations({
        state: query.state || undefined,
        place_type: query.place_type || undefined,
      });
      res.json(list);
    } catch (err) {
      next(err);
    }
  });

  router.get('/locations/:id', (req, res, next) => {
    try {
      const id = locationIdSchema.parse(req.params.id);
      const loc = data.getLocation(id);
      if (!loc) {
        throw new AppError(404, 'not_found', 'Location not found.');
      }
      res.json(loc);
    } catch (err) {
      next(err);
    }
  });

  router.get('/risk/map', (req, res, next) => {
    try {
      const query = riskMapQuerySchema.parse(req.query);
      const year = query.year ?? null;
      if (year !== null && !data.meta.years.includes(year)) {
        throw new AppError(400, 'validation_error', 'Unsupported year.', {
          details: [{ field: 'year', message: 'Year is not in meta.years.' }],
        });
      }
      res.json(data.riskMap(query.month, year));
    } catch (err) {
      next(err);
    }
  });

  router.get('/risk', (req, res, next) => {
    try {
      const query = riskQuerySchema.parse(req.query);
      const year = query.year ?? null;
      if (year !== null && !data.meta.years.includes(year)) {
        throw new AppError(400, 'validation_error', 'Unsupported year.', {
          details: [{ field: 'year', message: 'Year is not in meta.years.' }],
        });
      }
      const detail = data.riskDetail(query.location_id, query.month, year);
      if (!detail) {
        throw new AppError(
          404,
          'not_found',
          'No data for this location and month.'
        );
      }
      res.json(detail);
    } catch (err) {
      next(err);
    }
  });

  router.get('/explain/importance', (_req, res) => {
    res.setHeader(
      'X-Importance-Note',
      'Permutation importance of the Random Forest; reflects how the rule-based label was built, not real causes.'
    );
    const sorted = [...data.importance].sort((a, b) => b.value - a.value);
    res.json(sorted);
  });

  return router;
}