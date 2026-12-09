import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as quizService from '../services/quiz.service.js';
import { ROLES } from '../config/constants.js';
import { requireAuth, requireRole } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { idParamSchema, libraryQuerySchema } from '../validators/quiz.validator.js';

const router = Router();

router.use(requireAuth, requireRole(ROLES.HOST, ROLES.ADMIN));

router.get(
  '/',
  validate(libraryQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    const data = await quizService.listLibrary(req.validated.query);
    res.json({ success: true, data });
  }),
);

router.get(
  '/subjects',
  asyncHandler(async (_req, res) => {
    const subjects = await quizService.listLibrarySubjects();
    res.json({ success: true, data: { subjects } });
  }),
);

router.get(
  '/:id',
  validate(idParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const quiz = await quizService.getLibraryQuiz(req.params.id);
    res.json({ success: true, data: { quiz } });
  }),
);

export default router;
