import { z } from 'zod';
import {
  BLOOM_TAGS,
  DIFFICULTIES,
  QUESTION_MAX,
  QUESTION_TYPES,
  TIME_LIMIT_MAX,
  TIME_LIMIT_MIN,
  VISIBILITY,
} from '../config/constants.js';
import { assertQuestionValid } from '../utils/questionRules.js';

const optionSchema = z.object({
  id: z.string().trim().min(1).max(8),
  text: z.string().trim().min(1, 'Option text is required.').max(120),
  isCorrect: z.boolean().default(false),
});

const sliderSchema = z.object({
  min: z.number().finite(),
  max: z.number().finite(),
  step: z.number().finite().positive(),
  correctValue: z.number().finite(),
  tolerance: z.number().finite().positive(),
  unit: z.string().trim().max(20).default(''),
});

const baseQuestionSchema = z.object({
  type: z.enum(QUESTION_TYPES),
  text: z.string().trim().min(1, 'Question text is required.').max(200),
  imageUrl: z.string().trim().max(500).default(''),
  options: z.array(optionSchema).max(4).default([]),
  acceptedAnswers: z.array(z.string().trim().min(1).max(60)).max(5).default([]),
  slider: sliderSchema.optional(),
  timeLimitSec: z.number().int().min(TIME_LIMIT_MIN).max(TIME_LIMIT_MAX).default(20),
  pointsMultiplier: z.union([z.literal(0), z.literal(1), z.literal(2)]).default(1),
  difficulty: z.enum(DIFFICULTIES).default('MEDIUM'),
  bloomTag: z.enum([...BLOOM_TAGS, '']).default(''),
  explanation: z.string().trim().max(300).default(''),
});

export const questionSchema = baseQuestionSchema.superRefine((question, ctx) => {
  try {
    assertQuestionValid(question);
  } catch (error) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: error.message,
      path: ['__question'],
    });
  }
});

export const quizCreateSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Title must be at least 3 characters.')
    .max(120, 'Title must be 120 characters or fewer.'),
  description: z.string().trim().max(500).default(''),
  coverUrl: z.string().trim().max(500).default(''),
  visibility: z.enum(Object.values(VISIBILITY)).default(VISIBILITY.PRIVATE),
  subject: z.string().trim().max(50).default(''),
  questions: z
    .array(questionSchema)
    .min(1, 'Add at least one question.')
    .max(QUESTION_MAX, `A quiz can have at most ${QUESTION_MAX} questions.`),
});

export const quizUpdateSchema = quizCreateSchema.partial();

export const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(24),
  search: z.string().trim().max(100).optional(),
  sort: z
    .enum([
      '-createdAt',
      'createdAt',
      '-updatedAt',
      'updatedAt',
      'title',
      '-title',
      'timesPlayed',
      '-timesPlayed',
    ])
    .default('-createdAt'),
});

export const libraryQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(24),
  search: z.string().trim().max(100).optional(),
  subject: z.string().trim().max(50).optional(),
});

export const idParamSchema = z.object({
  id: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'That identifier is not valid.'),
});
