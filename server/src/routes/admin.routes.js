import { Router } from 'express';
import * as adminController from '../controllers/admin.controller.js';
import { ROLES } from '../config/constants.js';
import { requireAuth, requireRole } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import {
  adminQuizQuerySchema,
  idParamSchema,
  listUsersQuerySchema,
  moderateQuizSchema,
  updateUserSchema,
} from '../validators/admin.validator.js';

const router = Router();

router.use(requireAuth, requireRole(ROLES.ADMIN));

router.get('/metrics', adminController.metrics);
router.get('/users', validate(listUsersQuerySchema, 'query'), adminController.users);
router.patch(
  '/users/:id',
  validate(idParamSchema, 'params'),
  validate(updateUserSchema),
  adminController.updateUser,
);
router.get(
  '/quizzes',
  validate(adminQuizQuerySchema, 'query'),
  adminController.quizzes,
);
router.patch(
  '/quizzes/:id',
  validate(idParamSchema, 'params'),
  validate(moderateQuizSchema),
  adminController.moderateQuiz,
);
router.delete(
  '/quizzes/:id',
  validate(idParamSchema, 'params'),
  adminController.removeQuiz,
);

export default router;
