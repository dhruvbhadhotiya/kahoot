import { asyncHandler } from '../utils/asyncHandler.js';
import * as authService from '../services/auth.service.js';

export const register = asyncHandler(async (req, res) => {
  const data = await authService.registerHost(req.body);
  res.status(201).json({
    success: true,
    data,
    message: `Welcome to QuizBlitz, ${data.user.name.split(' ')[0]}!`,
  });
});

export const login = asyncHandler(async (req, res) => {
  const data = await authService.login(req.body);
  res.json({ success: true, data, message: `Welcome back, ${data.user.name.split(' ')[0]}!` });
});

export const me = asyncHandler(async (req, res) => {
  const user = await authService.getCurrentUser(req.user._id);
  res.json({ success: true, data: { user } });
});

export const logout = asyncHandler(async (_req, res) => {
  // Stateless JWT: the client drops the token. Kept as an endpoint so the
  // client has one predictable place to call and so we can blacklist later.
  res.json({ success: true, data: { loggedOut: true } });
});
