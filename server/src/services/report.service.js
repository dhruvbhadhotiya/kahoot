import { Game } from '../models/game.model.js';
import { Player } from '../models/player.model.js';
import { AppError } from '../utils/AppError.js';
import { flushGameWrites } from '../realtime/persistence.js';
import {
  computeQuestionStat,
  computeTeamScores,
  rankPlayers,
} from './scoring.service.js';

const asCsvCell = (value) => {
  const text = value === null || value === undefined ? '' : String(value);
  return `"${text.replace(/"/g, '""')}"`;
};

const csvRow = (values) => values.map(asCsvCell).join(',');

const loadFinishedGame = async (gameId, user) => {
  const preliminary = await Game.findById(gameId).select('hostId status');
  if (!preliminary) throw new AppError(404, 'GAME_NOT_FOUND', 'That game does not exist.');
  if (
    String(preliminary.hostId) !== String(user._id) &&
    user.role !== 'ADMIN'
  ) {
    throw new AppError(403, 'FORBIDDEN', 'This game belongs to another host.');
  }

  await flushGameWrites(gameId);

  const game = await Game.findById(gameId).populate('hostId', 'name');
  if (!game) throw new AppError(404, 'GAME_NOT_FOUND', 'That game does not exist.');
  if (game.status !== 'ENDED') {
    throw new AppError(409, 'GAME_NOT_FINISHED', 'Finish the game before opening its report.');
  }

  const players = await Player.find({ gameId }).sort({ joinedAt: 1 });
  return { game, players };
};

const buildQuestionRows = (game, players) => {
  return game.quizSnapshot.map((question, index) => {
    const answers = players.flatMap((player) =>
      player.answers
        .filter((answer) => answer.qIndex === index)
        .map((answer) => ({
          optionIds: answer.optionIds,
          text: answer.text,
          sliderValue: answer.sliderValue,
          correct: answer.correct,
          responseMs: answer.responseMs,
        })),
    );

    const stat = computeQuestionStat({
      question: { ...question.toObject(), qIndex: index },
      answers,
    });

    return {
      index,
      text: question.text,
      type: question.type,
      timeLimitSec: question.timeLimitSec,
      pointsMultiplier: question.pointsMultiplier,
      answeredCount: stat.answeredCount,
      correctCount: stat.correctCount,
      accuracy: stat.accuracy,
      avgResponseMs: stat.avgResponseMs,
      distribution: stat.distribution,
      explanation: question.explanation || '',
    };
  });
};

const buildPlayerRows = (game, ranked) => {
  const teamName = (teamId) =>
    game.teams.find((team) => team.id === teamId)?.name || null;

  return ranked.map((player) => {
    const scoredAnswers = player.answers.filter(
      (answer) => game.quizSnapshot[answer.qIndex]?.type !== 'POLL',
    );
    const correctCount = scoredAnswers.filter((answer) => answer.correct === true).length;
    const answeredCount = player.answers.length;
    const avgResponseMs = answeredCount
      ? Math.round(
          player.answers.reduce((total, answer) => total + (answer.responseMs || 0), 0) /
            answeredCount,
        )
      : 0;

    return {
      rank: player.rank,
      playerId: String(player._id),
      nickname: player.nickname,
      team: teamName(player.teamId),
      score: player.score,
      correctCount,
      answeredCount,
      accuracy: scoredAnswers.length ? correctCount / scoredAnswers.length : 0,
      avgResponseMs,
      bestStreak: player.bestStreak,
      kicked: Boolean(player.kicked),
    };
  });
};

export const buildReport = async (gameId, user) => {
  const { game, players } = await loadFinishedGame(gameId, user);

  const ranked = rankPlayers(
    players.map((player) => ({
      ...player.toObject(),
      _id: player._id,
    })),
  );

  const questionRows = buildQuestionRows(game, players);
  const playerRows = buildPlayerRows(game, ranked);

  const scoredQuestions = questionRows.filter((question) => question.type !== 'POLL');
  const totalAnswered = questionRows.reduce(
    (total, question) => total + question.answeredCount,
    0,
  );
  const totalCorrect = scoredQuestions.reduce(
    (total, question) => total + question.correctCount,
    0,
  );
  const totalScoredAnswers = scoredQuestions.reduce(
    (total, question) => total + question.answeredCount,
    0,
  );

  const hardest = questionRows
    .filter((question) => question.accuracy !== null && question.answeredCount > 0)
    .sort(
      (a, b) =>
        a.accuracy - b.accuracy || b.avgResponseMs - a.avgResponseMs,
    )
    .slice(0, 3)
    .map((question) => ({
      index: question.index,
      text: question.text,
      accuracy: question.accuracy,
      answeredCount: question.answeredCount,
    }));

  const teams =
    game.teamMode && game.teams.length
      ? computeTeamScores(ranked, game.teams).map((team) => ({
          teamId: team.teamId,
          name: team.name,
          color: team.color,
          memberCount: team.memberCount,
          score: team.score,
        }))
      : [];

  const startedAt = game.startedAt;
  const endedAt = game.endedAt;
  const durationSec =
    startedAt && endedAt
      ? Math.max(0, Math.round((endedAt.getTime() - startedAt.getTime()) / 1000))
      : 0;

  return {
    game: {
      id: String(game._id),
      pin: game.pin,
      quizTitle: game.quizTitle,
      hostName: game.hostId?.name || 'Host',
      teamMode: game.teamMode,
      startedAt,
      endedAt,
      durationSec,
      aborted: game.aborted,
      playerCount: playerRows.length,
    },
    summary: {
      players: playerRows.length,
      questions: questionRows.length,
      avgScore: playerRows.length
        ? Math.round(
            playerRows.reduce((total, player) => total + player.score, 0) /
              playerRows.length,
          )
        : 0,
      avgAccuracy: totalScoredAnswers ? totalCorrect / totalScoredAnswers : null,
      completionRate:
        playerRows.length && questionRows.length
          ? totalAnswered / (playerRows.length * questionRows.length)
          : 0,
    },
    questions: questionRows,
    hardest,
    players: playerRows,
    teams,
  };
};

export const reportToCsv = (report) => {
  const rows = [];
  rows.push(csvRow(['QuizBlitz report']));
  rows.push(csvRow(['Quiz', report.game.quizTitle]));
  rows.push(csvRow(['PIN', report.game.pin]));
  rows.push(csvRow(['Host', report.game.hostName]));
  rows.push(csvRow(['Players', report.summary.players]));
  rows.push(csvRow(['Questions', report.summary.questions]));
  rows.push(csvRow(['Average score', report.summary.avgScore]));
  rows.push(
    csvRow([
      'Average accuracy',
      report.summary.avgAccuracy === null
        ? ''
        : `${Math.round(report.summary.avgAccuracy * 100)}%`,
    ]),
  );
  rows.push(csvRow(['Completion', `${Math.round(report.summary.completionRate * 100)}%`]));
  rows.push('');
  rows.push(
    csvRow([
      'Question',
      'Type',
      'Answered',
      'Correct',
      'Accuracy',
      'Avg response ms',
    ]),
  );
  report.questions.forEach((question) => {
    rows.push(
      csvRow([
        question.index + 1,
        question.type,
        question.answeredCount,
        question.correctCount,
        question.accuracy === null ? '' : `${Math.round(question.accuracy * 100)}%`,
        question.avgResponseMs,
      ]),
    );
  });
  rows.push('');
  rows.push(
    csvRow([
      'Rank',
      'Nickname',
      'Team',
      'Score',
      'Correct',
      'Answered',
      'Accuracy',
      'Avg response ms',
      'Best streak',
    ]),
  );
  report.players.forEach((player) => {
    rows.push(
      csvRow([
        player.rank,
        player.nickname,
        player.team || '',
        player.score,
        player.correctCount,
        player.answeredCount,
        `${Math.round(player.accuracy * 100)}%`,
        player.avgResponseMs,
        player.bestStreak,
      ]),
    );
  });

  return `\uFEFF${rows.join('\r\n')}`;
};
