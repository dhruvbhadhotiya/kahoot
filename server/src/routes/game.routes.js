import { Router } from 'express';
import * as gameController from '../controllers/game.controller.js';
import { ROLES } from '../config/constants.js';
import { requireAuth, requireRole } from '../middlewares/auth.js';
import { joinLimiter } from '../middlewares/rateLimit.js';
import { validate } from '../middlewares/validate.js';
import {
  createGameSchema,
  joinGameSchema,
  listGamesQuerySchema,
  pinParamSchema,
} from '../validators/game.validator.js';

const router = Router();

// Public routes (used by the landing/join screens).
router.get('/:pin/info', validate(pinParamSchema, 'params'), gameController.info);
router.post(
  '/:pin/join',
  joinLimiter,
  validate(pinParamSchema, 'params'),
  validate(joinGameSchema),
  gameController.join,
);

// Everything below requires a host/admin.
router.use(requireAuth);

router.post(
  '/',
  requireRole(ROLES.HOST),
  validate(createGameSchema),
  gameController.create,
);

router.get(
  '/',
  requireRole(ROLES.HOST),
  validate(listGamesQuerySchema, 'query'),
  gameController.list,
);

router.get(
  '/:pin/host',
  requireRole(ROLES.HOST, ROLES.ADMIN),
  validate(pinParamSchema, 'params'),
  gameController.hostState,
);

export default router;
