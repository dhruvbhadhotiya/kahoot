import { asyncHandler } from '../utils/asyncHandler.js';
import * as quizService from '../services/quiz.service.js';

export const list = asyncHandler(async (req, res) => {
  const data = await quizService.listOwnQuizzes(req.user, req.validated.query);
  res.json({ success: true, data });
});

export const create = asyncHandler(async (req, res) => {
  const quiz = await quizService.createQuiz(req.user, req.body);
  res.status(201).json({ success: true, data: { quiz }, message: 'Quiz created.' });
});

export const getOne = asyncHandler(async (req, res) => {
  const quiz = await quizService.getQuiz(req.params.id, req.user);
  res.json({ success: true, data: { quiz } });
});

export const update = asyncHandler(async (req, res) => {
  const quiz = await quizService.updateQuiz(req.params.id, req.user, req.body);
  res.json({ success: true, data: { quiz }, message: 'Quiz saved.' });
});

export const remove = asyncHandler(async (req, res) => {
  const data = await quizService.deleteQuiz(req.params.id, req.user);
  res.json({ success: true, data, message: 'Quiz deleted.' });
});

export const duplicate = asyncHandler(async (req, res) => {
  const quiz = await quizService.duplicateQuiz(req.params.id, req.user);
  res.status(201).json({ success: true, data: { quiz }, message: 'Quiz duplicated.' });
});
