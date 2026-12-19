import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { deleteUser, publicUser } from '../services/userService.js';
import { clearRefreshCookie } from './auth.js';

export default function meRoutes() {
  const router = Router();

  router.use(requireAuth);

  router.get('/', (req, res) => {
    res.json(publicUser(req.user));
  });

  router.delete('/', (req, res) => {
    deleteUser(req.user.id);
    clearRefreshCookie(res);
    res.status(204).end();
  });

  return router;
}