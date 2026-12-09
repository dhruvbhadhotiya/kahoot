import { Game } from '../models/game.model.js';
import { Quiz } from '../models/quiz.model.js';
import { ROLES } from '../config/constants.js';
import { AppError } from '../utils/AppError.js';
import { escapeRegex } from '../utils/search.js';

const SORT_FIELDS = ['createdAt', 'updatedAt', 'title', 'timesPlayed'];

const parseSort = (sort = '-createdAt') => {
  const descending = sort.startsWith('-');
  const field = descending ? sort.slice(1) : sort;
  return { [SORT_FIELDS.includes(field) ? field : 'createdAt']: descending ? -1 : 1 };
};

const paginate = async (model, filter, { page, limit, sort, populate } = {}) => {
  let query = model.find(filter).sort(sort ? parseSort(sort) : { createdAt: -1 });
  if (populate) query = query.populate(populate);
  const [items, total] = await Promise.all([
    query.skip((page - 1) * limit).limit(limit),
    model.countDocuments(filter),
  ]);
  return {
    items: items.map((item) => item.toJSON()),
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  };
};

const loadQuiz = async (id) => {
  const quiz = await Quiz.findById(id);
  if (!quiz) throw new AppError(404, 'QUIZ_NOT_FOUND', 'That quiz does not exist.');
  return quiz;
};

const assertOwner = (quiz, user) => {
  if (String(quiz.ownerId) !== String(user._id)) {
    throw new AppError(403, 'FORBIDDEN', 'This quiz belongs to another host.');
  }
};

const titleCopy = (title) =>
  title.length > 108 ? `${title.slice(0, 108)} (copy)` : `${title} (copy)`;

export const questionToPlain = (question) => {
  const plain = typeof question.toObject === 'function' ? question.toObject() : question;
  return {
    type: plain.type,
    text: plain.text,
    imageUrl: plain.imageUrl || '',
    options: (plain.options || []).map((option) => ({
      id: option.id,
      text: option.text,
      isCorrect: Boolean(option.isCorrect),
    })),
    acceptedAnswers: plain.acceptedAnswers || [],
    slider: plain.slider
      ? {
          min: plain.slider.min,
          max: plain.slider.max,
          step: plain.slider.step,
          correctValue: plain.slider.correctValue,
          tolerance: plain.slider.tolerance,
          unit: plain.slider.unit || '',
        }
      : undefined,
    timeLimitSec: plain.timeLimitSec,
    pointsMultiplier: plain.pointsMultiplier,
    difficulty: plain.difficulty,
    bloomTag: plain.bloomTag || '',
    explanation: plain.explanation || '',
  };
};

export const listOwnQuizzes = async (user, query) => {
  const filter = { ownerId: user._id };
  if (query.search) {
    const regex = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ title: regex }, { description: regex }, { subject: regex }];
  }
  return paginate(Quiz, filter, query);
};

export const createQuiz = async (user, payload) => {
  const quiz = await Quiz.create({ ...payload, ownerId: user._id });
  return quiz.toJSON();
};

export const getQuiz = async (id, user) => {
  const quiz = await loadQuiz(id);
  const isOwner = String(quiz.ownerId) === String(user._id);
  if (!isOwner && user.role !== ROLES.ADMIN) {
    throw new AppError(403, 'FORBIDDEN', 'This quiz belongs to another host.');
  }
  return quiz.toJSON();
};

export const updateQuiz = async (id, user, payload) => {
  const quiz = await loadQuiz(id);
  assertOwner(quiz, user);

  const editable = ['title', 'description', 'coverUrl', 'visibility', 'subject', 'questions'];
  editable.forEach((field) => {
    if (payload[field] !== undefined) quiz[field] = payload[field];
  });

  await quiz.save();
  return quiz.toJSON();
};

export const deleteQuiz = async (id, user) => {
  const quiz = await loadQuiz(id);
  assertOwner(quiz, user);

  const activeGame = await Game.findOne({
    quizId: quiz._id,
    status: { $in: ['LOBBY', 'LIVE'] },
  }).select('_id pin');
  if (activeGame) {
    throw new AppError(
      409,
      'GAME_IN_PROGRESS',
      `This quiz is in a live game (PIN ${activeGame.pin}). End the game first.`,
    );
  }

  await quiz.deleteOne();
  return { id: String(quiz._id) };
};

export const duplicateQuiz = async (id, user) => {
  const quiz = await loadQuiz(id);
  const isOwner = String(quiz.ownerId) === String(user._id);
  const canCopy = isOwner || user.role === ROLES.ADMIN || quiz.visibility === 'PUBLIC';
  if (!canCopy) {
    throw new AppError(403, 'FORBIDDEN', 'Only public quizzes can be copied.');
  }

  const copy = await Quiz.create({
    ownerId: user._id,
    title: titleCopy(quiz.title),
    description: quiz.description,
    coverUrl: quiz.coverUrl,
    visibility: 'PRIVATE',
    subject: quiz.subject,
    questions: quiz.questions.map(questionToPlain),
  });

  return copy.toJSON();
};

export const listLibrary = async (query) => {
  const filter = { visibility: 'PUBLIC' };
  if (query.search) {
    const regex = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ title: regex }, { description: regex }, { subject: regex }];
  }
  if (query.subject) {
    filter.subject = new RegExp(`^${escapeRegex(query.subject)}$`, 'i');
  }

  return paginate(Quiz, filter, {
    ...query,
    populate: { path: 'ownerId', select: 'name' },
  });
};

export const listLibrarySubjects = async () => {
  const subjects = await Quiz.distinct('subject', {
    visibility: 'PUBLIC',
    subject: { $ne: '' },
  });
  return subjects
    .map((subject) => String(subject).trim())
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b));
};

export const getLibraryQuiz = async (id) => {
  const quiz = await Quiz.findOne({ _id: id, visibility: 'PUBLIC' }).populate(
    'ownerId',
    'name',
  );
  if (!quiz) throw new AppError(404, 'QUIZ_NOT_FOUND', 'That public quiz does not exist.');
  return quiz.toJSON();
};
