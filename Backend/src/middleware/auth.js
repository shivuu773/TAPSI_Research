import { AppError } from '../lib/errors.js';
import { verifyAccess } from '../lib/tokens.js';
import { getUser } from '../services/userService.js';

export function requireAuth(req, _res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    next(new AppError(401, 'unauthorized', 'Authentication required.'));
    return;
  }

  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    next(new AppError(401, 'unauthorized', 'Authentication required.'));
    return;
  }

  try {
    const payload = verifyAccess(token);
    if (!payload || typeof payload.sub !== 'string') {
      throw new Error('Invalid token subject');
    }
    const user = getUser(payload.sub);
    if (!user) {
      throw new Error('User not found');
    }
    req.user = user;
    next();
  } catch {
    next(new AppError(401, 'unauthorized', 'Invalid or expired token.'));
  }
}

export function requireCustomHeader(req, _res, next) {
  if (req.headers['x-requested-with'] !== 'tapsi') {
    next(new AppError(403, 'forbidden', 'Missing required request header.'));
    return;
  }
  next();
}