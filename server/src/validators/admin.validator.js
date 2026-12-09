import { z } from 'zod';
import { ROLES, VISIBILITY } from '../config/constants.js';
import { idParamSchema } from './quiz.validator.js';

export const listUsersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(24),
  search: z.string().trim().max(100).optional(),
  role: z.enum(Object.values(ROLES)).optional(),
});

export const updateUserSchema = z
  .object({
    isActive: z.boolean().optional(),
    role: z.enum(Object.values(ROLES)).optional(),
  })
  .refine((value) => value.isActive !== undefined || value.role !== undefined, {
    message: 'Change the role or active state.',
  });

export const adminQuizQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(24),
  search: z.string().trim().max(100).optional(),
  visibility: z.enum(Object.values(VISIBILITY)).optional(),
});

export const moderateQuizSchema = z
  .object({ visibility: z.enum(Object.values(VISIBILITY)) })
  .strict();

export { idParamSchema };
