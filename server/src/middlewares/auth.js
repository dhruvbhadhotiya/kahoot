import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/user.model.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

/**
 * Verify the Bearer token, load the user, and reject disabled accounts.
 * The DB lookup is intentional: deactivating a host must take effect immediately.
 */
export const requireAuth = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    throw new AppError(401, 'UNAUTHENTICATED', 'Sign in to continue.');
  }

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch {
    throw new AppError(401, 'TOKEN_INVALID', 'Your session has expired. Sign in again.');
  }

  const user = await User.findById(payload.sub);
  if (!user) {
    throw new AppError(401, 'TOKEN_INVALID', 'This account no longer exists.');
  }
  if (!user.isActive) {
    throw new AppError(403, 'ACCOUNT_DISABLED', 'This account has been disabled.');
  }

  req.user = user;
  req.auth = payload;
  return next();
});

/** Role guard; must run after requireAuth. */
export const requireRole = (...roles) => (req, _res, next) => {
  if (!req.user) {
    return next(new AppError(401, 'UNAUTHENTICATED', 'Sign in to continue.'));
  }
  if (!roles.includes(req.user.role)) {
    return next(new AppError(403, 'FORBIDDEN', 'You do not have permission to do that.'));
  }
  return next();
};
