import { z } from 'zod';
import { DIFFICULTIES, QUESTION_TYPES } from '../config/constants.js';

export const regenerateSchema = z
  .object({
    question: z.record(z.any()),
    type: z.enum(QUESTION_TYPES),
    difficulty: z.enum(DIFFICULTIES).optional(),
    topic: z.string().trim().max(200).optional(),
  })
  .strict();
