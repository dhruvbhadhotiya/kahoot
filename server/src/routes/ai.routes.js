import { Router } from 'express';
import * as aiController from '../controllers/ai.controller.js';
import { ROLES } from '../config/constants.js';
import { requireAuth, requireRole } from '../middlewares/auth.js';
import { aiLimiter } from '../middlewares/rateLimit.js';
import { uploadPdf } from '../middlewares/pdfUpload.js';
import { validate } from '../middlewares/validate.js';
import { idParamSchema } from '../validators/quiz.validator.js';
import { regenerateSchema } from '../validators/ai.validator.js';

const router = Router();

router.use(requireAuth, requireRole(ROLES.HOST));

router.post('/generate', aiLimiter, uploadPdf, aiController.generate);
router.post(
  '/regenerate',
  aiLimiter,
  validate(regenerateSchema),
  aiController.regenerate,
);
router.get('/jobs/:id', validate(idParamSchema, 'params'), aiController.job);

export default router;
