import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError } from '../utils/AppError.js';
import { DIFFICULTIES, QUESTION_TYPES } from '../config/constants.js';
import * as aiService from '../services/ai.service.js';

const parseTypes = (raw) => {
  let values = raw;
  if (typeof raw === 'string') {
    try {
      values = JSON.parse(raw);
    } catch {
      values = raw.split(',');
    }
  }
  const list = Array.isArray(values) ? values : [values];
  return [
    ...new Set(
      list
        .map((value) => String(value || '').trim().toUpperCase())
        .filter((value) => QUESTION_TYPES.includes(value)),
    ),
  ];
};

export const generate = asyncHandler(async (req, res) => {
  const count = Number(req.body.count ?? 10);
  if (!Number.isInteger(count) || count < 1 || count > 20) {
    throw new AppError(400, 'INVALID_COUNT', 'Ask for between 1 and 20 questions.');
  }

  const types = parseTypes(req.body.types);
  if (!types.length) {
    throw new AppError(400, 'INVALID_TYPES', 'Choose at least one question type.');
  }

  const difficulty = String(req.body.difficulty || 'MEDIUM').toUpperCase();
  if (!DIFFICULTIES.includes(difficulty)) {
    throw new AppError(400, 'INVALID_DIFFICULTY', 'Choose easy, medium or hard.');
  }

  const topic = String(req.body.topic || '').trim();
  if (!topic && !req.file) {
    throw new AppError(400, 'TOPIC_REQUIRED', 'Enter a topic or upload a PDF.');
  }

  const data = await aiService.generateQuestions({
    hostId: req.user._id,
    topic,
    pdfBuffer: req.file?.buffer,
    count,
    types,
    difficulty,
  });

  res.status(201).json({
    success: true,
    data,
    message:
      data.provider === 'mock'
        ? 'Mock drafts generated. Review them before adding.'
        : 'AI drafts generated. Review them before adding.',
  });
});

export const regenerate = asyncHandler(async (req, res) => {
  const data = await aiService.regenerateQuestion({
    question: req.body.question,
    type: req.body.type,
    difficulty: req.body.difficulty,
    topic: req.body.topic,
  });
  res.json({ success: true, data });
});

export const job = asyncHandler(async (req, res) => {
  const data = await aiService.getJob(req.params.id, req.user._id);
  res.json({ success: true, data: { job: data } });
});
