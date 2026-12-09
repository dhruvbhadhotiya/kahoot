import { asyncHandler } from '../utils/asyncHandler.js';
import * as reportService from '../services/report.service.js';

export const report = asyncHandler(async (req, res) => {
  const data = await reportService.buildReport(req.params.id, req.user);
  res.json({ success: true, data });
});

export const csv = asyncHandler(async (req, res) => {
  const report = await reportService.buildReport(req.params.id, req.user);
  const content = reportService.reportToCsv(report);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="quizblitz-${report.game.pin}.csv"`,
  );
  res.send(content);
});
