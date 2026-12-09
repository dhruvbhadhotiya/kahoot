import { Game } from '../models/game.model.js';
import { Quiz } from '../models/quiz.model.js';
import { User } from '../models/user.model.js';
import { AppError } from '../utils/AppError.js';
import { escapeRegex } from '../utils/search.js';
import * as registry from '../realtime/registry.js';

export const getMetrics = async () => {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [totalUsers, activeUsers, totalQuizzes, publicQuizzes, gamesLast24h] =
    await Promise.all([
      User.countDocuments({}),
      User.countDocuments({ isActive: true }),
      Quiz.countDocuments({}),
      Quiz.countDocuments({ visibility: 'PUBLIC' }),
      Game.countDocuments({ createdAt: { $gte: since } }),
    ]);

  const live = registry.metrics();
  const hostIds = [...new Set(live.games.map((game) => game.hostId))];
  const hosts = await User.find({ _id: { $in: hostIds } }).select('name');
  const hostNames = new Map(hosts.map((host) => [String(host._id), host.name]));

  return {
    ...live,
    totalUsers,
    activeUsers,
    totalQuizzes,
    publicQuizzes,
    gamesLast24h,
    games: live.games.map((game) => ({
      ...game,
      hostName: hostNames.get(String(game.hostId)) || 'Host',
    })),
  };
};

export const listUsers = async (query) => {
  const filter = {};
  if (query.role) filter.role = query.role;
  if (query.search) {
    const regex = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ name: regex }, { email: regex }];
  }

  const [items, total] = await Promise.all([
    User.find(filter)
      .sort({ createdAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit),
    User.countDocuments(filter),
  ]);

  return {
    items: items.map((user) => user.toJSON()),
    page: query.page,
    limit: query.limit,
    total,
    totalPages: Math.ceil(total / query.limit),
  };
};

const assertAdminRemains = async (target, nextState) => {
  const losingAdmin =
    target.role === 'ADMIN' &&
    ((nextState.role !== undefined && nextState.role !== 'ADMIN') ||
      nextState.isActive === false);
  if (!losingAdmin) return;

  const remaining = await User.countDocuments({
    _id: { $ne: target._id },
    role: 'ADMIN',
    isActive: true,
  });
  if (remaining < 1) {
    throw new AppError(409, 'LAST_ADMIN', 'Keep at least one active admin account.');
  }
};

export const updateUser = async (id, changes, currentUserId) => {
  const user = await User.findById(id);
  if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'That user does not exist.');

  if (String(user._id) === String(currentUserId) && changes.isActive === false) {
    throw new AppError(400, 'CANNOT_DEACTIVATE_SELF', 'You cannot deactivate your own account.');
  }

  await assertAdminRemains(user, changes);

  if (changes.isActive !== undefined) user.isActive = changes.isActive;
  if (changes.role !== undefined) user.role = changes.role;
  await user.save({ validateBeforeSave: false });
  return user.toJSON();
};

export const listQuizzes = async (query) => {
  const filter = {};
  if (query.visibility) filter.visibility = query.visibility;
  if (query.search) {
    const regex = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ title: regex }, { subject: regex }, { description: regex }];
  }

  const [items, total] = await Promise.all([
    Quiz.find(filter)
      .sort({ createdAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .populate('ownerId', 'name email'),
    Quiz.countDocuments(filter),
  ]);

  return {
    items: items.map((quiz) => quiz.toJSON()),
    page: query.page,
    limit: query.limit,
    total,
    totalPages: Math.ceil(total / query.limit),
  };
};

export const moderateQuiz = async (id, { visibility }) => {
  const quiz = await Quiz.findById(id);
  if (!quiz) throw new AppError(404, 'QUIZ_NOT_FOUND', 'That quiz does not exist.');
  quiz.visibility = visibility;
  await quiz.save();
  return quiz.toJSON();
};

export const deleteQuiz = async (id) => {
  const quiz = await Quiz.findById(id);
  if (!quiz) throw new AppError(404, 'QUIZ_NOT_FOUND', 'That quiz does not exist.');

  const activeGame = await Game.findOne({
    quizId: quiz._id,
    status: { $in: ['LOBBY', 'LIVE'] },
  }).select('_id pin');
  if (activeGame) {
    throw new AppError(
      409,
      'GAME_IN_PROGRESS',
      `This quiz is used by live game ${activeGame.pin}.`,
    );
  }

  await quiz.deleteOne();
  return { id: String(quiz._id) };
};
