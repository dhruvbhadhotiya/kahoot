import { Router } from 'express';
import * as quizController from '../controllers/quiz.controller.js';
import { ROLES } from '../config/constants.js';
import { requireAuth, requireRole } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import {
  idParamSchema,
  listQuerySchema,
  quizCreateSchema,
  quizUpdateSchema,
} from '../validators/quiz.validator.js';

const router = Router();

router.use(requireAuth);

router.get('/', requireRole(ROLES.HOST), validate(listQuerySchema, 'query'), quizController.list);

router.post(
  '/',
  requireRole(ROLES.HOST),
  validate(quizCreateSchema),
  quizController.create,
);

router.get('/:id', validate(idParamSchema, 'params'), quizController.getOne);

router.patch(
  '/:id',
  requireRole(ROLES.HOST, ROLES.ADMIN),
  validate(idParamSchema, 'params'),
  validate(quizUpdateSchema),
  quizController.update,
);

router.delete(
  '/:id',
  requireRole(ROLES.HOST, ROLES.ADMIN),
  validate(idParamSchema, 'params'),
  quizController.remove,
);

router.post(
  '/:id/duplicate',
  requireRole(ROLES.HOST, ROLES.ADMIN),
  validate(idParamSchema, 'params'),
  quizController.duplicate,
);

export default router;
