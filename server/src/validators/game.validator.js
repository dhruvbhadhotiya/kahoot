import { z } from 'zod';

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'That identifier is not valid.');
const pin = z.string().regex(/^\d{6}$/, 'A game PIN is six digits.');

export const createGameSchema = z
  .object({
    quizId: objectId,
    teamMode: z.boolean().optional().default(false),
  })
  .strict();

export const joinGameSchema = z
  .object({
    nickname: z.string({ required_error: 'Nickname is required.' }).max(50),
    deviceId: z.string().trim().max(64).optional().default(''),
  })
  .strict();

export const pinParamSchema = z.object({ pin });
export const gameIdParamSchema = z.object({ id: objectId });

export const listGamesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  status: z.enum(['LOBBY', 'LIVE', 'ENDED']).optional(),
  search: z.string().trim().max(100).optional(),
  sort: z
    .enum(['-createdAt', 'createdAt', '-startedAt', 'startedAt', '-endedAt', 'endedAt'])
    .default('-createdAt'),
});
