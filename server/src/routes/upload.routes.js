import { Router } from 'express';
import { ROLES } from '../config/constants.js';
import { requireAuth, requireRole } from '../middlewares/auth.js';
import { uploadImage as uploadMiddleware } from '../middlewares/upload.js';
import { uploadLimiter } from '../middlewares/rateLimit.js';
import { uploadImage } from '../controllers/upload.controller.js';

const router = Router();

router.post(
  '/',
  requireAuth,
  requireRole(ROLES.HOST),
  uploadLimiter,
  uploadMiddleware,
  uploadImage,
);

export default router;
