import { asyncHandler } from '../utils/asyncHandler.js';
import * as gameService from '../services/game.service.js';

export const create = asyncHandler(async (req, res) => {
  const data = await gameService.createGame(req.user, req.body);
  res.status(201).json({ success: true, data, message: 'Game created.' });
});

export const info = asyncHandler(async (req, res) => {
  const data = await gameService.getGameInfo(req.params.pin);
  res.json({ success: true, data });
});

export const join = asyncHandler(async (req, res) => {
  const data = await gameService.joinGame(req.params.pin, req.body, req.ip);
  res.status(201).json({ success: true, data, message: "You're in!" });
});

export const hostState = asyncHandler(async (req, res) => {
  const data = await gameService.getHostGame(req.params.pin, req.user);
  res.json({ success: true, data });
});

export const list = asyncHandler(async (req, res) => {
  const data = await gameService.listGames(req.user, req.validated.query);
  res.json({ success: true, data });
});
