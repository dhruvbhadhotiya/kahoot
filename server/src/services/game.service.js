import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { TEAM_PRESETS } from '../config/constants.js';
import { Game } from '../models/game.model.js';
import { Player } from '../models/player.model.js';
import { Quiz } from '../models/quiz.model.js';
import { AppError } from '../utils/AppError.js';
import { generatePin, generatePlayerToken, hashIp, hashToken } from '../utils/pin.js';
import { nicknameIssues, nicknameKey, normalizeNickname, suggestNicknames } from '../utils/nickname.js';
import { escapeRegex } from '../utils/search.js';
import { questionToPlain } from './quiz.service.js';
import { LiveGame } from '../realtime/game.engine.js';
import { createGameEmitter } from '../realtime/emitter.js';
import { buildHooks, flushGameWrites } from '../realtime/persistence.js';
import * as registry from '../realtime/registry.js';
import { logger } from '../utils/logger.js';

const SORT_FIELDS = ['createdAt', 'startedAt', 'endedAt'];

const parseSort = (sort = '-createdAt') => {
  const descending = sort.startsWith('-');
  const field = descending ? sort.slice(1) : sort;
  return { [SORT_FIELDS.includes(field) ? field : 'createdAt']: descending ? -1 : 1 };
};

export const createGame = async (user, { quizId, teamMode = false }) => {
  const quiz = await Quiz.findById(quizId);
  if (!quiz) throw new AppError(404, 'QUIZ_NOT_FOUND', 'That quiz does not exist.');
  if (String(quiz.ownerId) !== String(user._id)) {
    throw new AppError(403, 'FORBIDDEN', 'This quiz belongs to another host.');
  }
  if (!quiz.questions?.length) {
    throw new AppError(400, 'EMPTY_QUIZ', 'Add at least one question before hosting.');
  }

  const questions = quiz.questions.map(questionToPlain);
  const teams = teamMode ? TEAM_PRESETS.map((team) => ({ ...team })) : [];

  let game = null;
  let pin = null;

  for (let attempt = 0; attempt < 10; attempt += 1) {
    pin = generatePin();
    const taken = await Game.exists({ activePin: pin });
    if (taken) continue;

    try {
      game = await Game.create({
        quizId: quiz._id,
        hostId: user._id,
        pin,
        activePin: pin,
        status: 'LOBBY',
        phase: 'LOBBY',
        quizTitle: quiz.title,
        quizSnapshot: questions,
        teamMode: Boolean(teamMode),
        teams,
      });
      break;
    } catch (error) {
      if (error.code !== 11000) throw error;
    }
  }

  if (!game) {
    throw new AppError(
      503,
      'PIN_UNAVAILABLE',
      'Could not allocate a game PIN. Please try again.',
    );
  }

  const live = new LiveGame({
    gameId: String(game._id),
    quizId: String(quiz._id),
    pin,
    hostId: String(user._id),
    quizTitle: quiz.title,
    questions,
    teams,
    teamMode: Boolean(teamMode),
    hooks: buildHooks({ gameId: String(game._id), quizId: String(quiz._id) }),
    emitter: createGameEmitter(String(game._id)),
    config: {
      previewMs: env.questionPreviewMs,
      graceMs: env.answerGraceMs,
      autoAdvanceMs: env.revealAutoAdvanceMs,
    },
  });

  registry.register(live);

  return {
    gameId: String(game._id),
    pin,
    quizTitle: quiz.title,
    teamMode: Boolean(teamMode),
    status: game.status,
  };
};

export const getGameInfo = async (pin) => {
  const game = await Game.findOne({ activePin: pin }).populate('hostId', 'name');
  if (!game) throw new AppError(404, 'GAME_NOT_FOUND', 'No live game uses that PIN.');

  const live = registry.getById(game._id);
  return {
    gameId: String(game._id),
    pin: game.pin,
    quizTitle: game.quizTitle,
    hostName: game.hostId?.name || 'A host',
    status: live?.status || game.status,
    phase: live?.phase || game.phase,
    locked: live?.locked ?? game.locked,
    teamMode: game.teamMode,
    playerCount: live?.activePlayers().length ?? 0,
    totalQuestions: game.quizSnapshot.length,
  };
};

export const joinGame = async (pin, { nickname: rawNickname, deviceId = '' }, ip) => {
  const game = await Game.findOne({ activePin: pin });
  if (!game) throw new AppError(404, 'GAME_NOT_FOUND', 'No live game uses that PIN.');

  const live = registry.getById(game._id);
  if (!live) {
    throw new AppError(409, 'GAME_NOT_ACTIVE', 'This game is not accepting players.');
  }
  if (live.status !== 'LOBBY' || game.status !== 'LOBBY') {
    throw new AppError(409, 'GAME_ALREADY_STARTED', 'This game has already started.');
  }
  if (live.locked || game.locked) {
    throw new AppError(403, 'LOBBY_LOCKED', 'The host has locked this lobby.');
  }
  if (live.activePlayers().length >= env.maxPlayersPerGame) {
    throw new AppError(409, 'GAME_FULL', 'This game is full.');
  }

  const nickname = normalizeNickname(rawNickname);
  const issues = nicknameIssues(nickname);
  if (issues.length) {
    throw new AppError(
      400,
      'INVALID_NICKNAME',
      issues[0],
      issues.map((message) => ({ field: 'nickname', message })),
    );
  }

  const key = nicknameKey(nickname);
  const taken = await Player.exists({ gameId: game._id, nicknameLower: key });
  if (taken) {
    const suggestions = suggestNicknames(nickname);
    throw new AppError(
      409,
      'NICKNAME_TAKEN',
      `"${nickname}" is already taken. Try ${suggestions.join(', ')}.`,
      suggestions.map((suggestion) => ({ field: 'nickname', message: suggestion })),
    );
  }

  if (deviceId) {
    const blocked = await Player.exists({ gameId: game._id, deviceId, kicked: true });
    if (blocked) {
      throw new AppError(403, 'KICKED', 'You were removed from this game by the host.');
    }
  }

  const teamId = live.teamMode ? live.nextTeamId() : null;
  const playerToken = generatePlayerToken();

  let player;
  try {
    player = await Player.create({
      gameId: game._id,
      nickname,
      nicknameLower: key,
      tokenHash: hashToken(playerToken),
      deviceId,
      ipHash: hashIp(ip),
      teamId,
      connected: true,
      joinedAt: new Date(),
    });
  } catch (error) {
    if (error.code === 11000) {
      throw new AppError(409, 'NICKNAME_TAKEN', 'That nickname was just taken. Pick another.');
    }
    throw error;
  }

  live.addPlayer({
    playerId: String(player._id),
    nickname,
    teamId,
    joinedAt: player.joinedAt,
  });

  const team = live.teams.find((entry) => entry.id === teamId);

  return {
    gameId: String(game._id),
    playerId: String(player._id),
    playerToken,
    nickname,
    teamId,
    teamName: team?.name || null,
  };
};

export const getHostGame = async (pin, user) => {
  let game = await Game.findOne({ activePin: pin }).select('_id hostId');
  if (!game) {
    // The PIN is freed at PODIUM; the host may still refresh the podium screen.
    game = await Game.findOne({ pin, hostId: user._id, status: 'ENDED' })
      .sort({ createdAt: -1 })
      .select('_id hostId');
  }
  if (!game) throw new AppError(404, 'GAME_NOT_FOUND', 'No live game uses that PIN.');
  if (String(game.hostId) !== String(user._id)) {
    throw new AppError(403, 'FORBIDDEN', 'This game belongs to another host.');
  }

  const live = registry.getById(game._id);
  if (!live) throw new AppError(409, 'GAME_NOT_ACTIVE', 'This game is no longer active.');
  return live.hostSnapshot();
};

export const listGames = async (user, query) => {
  const filter = { hostId: user._id };
  if (query.status) filter.status = query.status;
  if (query.search) {
    filter.quizTitle = new RegExp(escapeRegex(query.search), 'i');
  }

  const [items, total] = await Promise.all([
    Game.find(filter)
      .select('-quizSnapshot -stats')
      .sort(parseSort(query.sort))
      .skip((query.page - 1) * query.limit)
      .limit(query.limit),
    Game.countDocuments(filter),
  ]);

  return {
    items: items.map((game) => game.toJSON()),
    page: query.page,
    limit: query.limit,
    total,
    totalPages: Math.ceil(total / query.limit),
  };
};

export const endGameSilently = async (gameId) => {
  await Game.updateOne(
    { _id: gameId },
    {
      $set: { status: 'ENDED', phase: 'ENDED', paused: false, endedAt: new Date() },
      $unset: { activePin: 1 },
    },
  );
  registry.remove(gameId);
  await flushGameWrites(gameId);
};

/**
 * Called once at boot. Mid-game state lives in memory, so a process restart
 * cannot resume fairly; close those games with whatever was persisted.
 */
export const cleanupStaleGames = async () => {
  const result = await Game.updateMany(
    { status: { $in: ['LOBBY', 'LIVE'] } },
    {
      $set: {
        status: 'ENDED',
        phase: 'ENDED',
        paused: false,
        aborted: true,
        endedAt: new Date(),
      },
      $unset: { activePin: 1 },
    },
  );
  if (result.modifiedCount > 0) {
    logger.warn(`Aborted ${result.modifiedCount} stale game(s) after restart.`);
  }
};

export const isValidObjectId = (value) => mongoose.isValidObjectId(value);

export { flushGameWrites };
