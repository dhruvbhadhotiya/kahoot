import { asyncHandler } from '../utils/asyncHandler.js';
import * as adminService from '../services/admin.service.js';

export const metrics = asyncHandler(async (_req, res) => {
  const data = await adminService.getMetrics();
  res.json({ success: true, data });
});

export const users = asyncHandler(async (req, res) => {
  const data = await adminService.listUsers(req.validated.query);
  res.json({ success: true, data });
});

export const updateUser = asyncHandler(async (req, res) => {
  const user = await adminService.updateUser(req.params.id, req.body, req.user._id);
  res.json({ success: true, data: { user }, message: 'User updated.' });
});

export const quizzes = asyncHandler(async (req, res) => {
  const data = await adminService.listQuizzes(req.validated.query);
  res.json({ success: true, data });
});

export const moderateQuiz = asyncHandler(async (req, res) => {
  const quiz = await adminService.moderateQuiz(req.params.id, req.body);
  res.json({ success: true, data: { quiz }, message: 'Quiz updated.' });
});

export const removeQuiz = asyncHandler(async (req, res) => {
  const data = await adminService.deleteQuiz(req.params.id);
  res.json({ success: true, data, message: 'Quiz deleted.' });
});
