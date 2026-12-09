import { AppError } from '../utils/AppError.js';

export const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

export const normalizeText = (value) =>
  String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');

export const getCorrectOptionIds = (question) =>
  (question.options || []).filter((option) => option.isCorrect).map((option) => option.id);

export const isPoll = (question) => question.type === 'POLL';

/**
 * Server-authoritative response time.
 * rtt is capped so a client cannot claim an absurd latency to gain time.
 */
export const computeResponseMs = ({
  releasedAt,
  receivedAt,
  rttMs = 0,
  timeLimitMs,
}) => {
  const latency = clamp(Number(rttMs) || 0, 0, 2000);
  const raw = Number(receivedAt) - Number(releasedAt) - latency / 2;
  return Math.round(clamp(raw, 0, timeLimitMs));
};

/** Normalise and validate a submitted answer for the question type. */
export const validateAnswerForQuestion = (question, answer = {}) => {
  const optionIds = Array.isArray(answer.optionIds)
    ? answer.optionIds.map((id) => String(id))
    : [];
  const text = String(answer.text ?? '');
  const sliderValue = answer.sliderValue === null || answer.sliderValue === undefined
    ? null
    : Number(answer.sliderValue);

  const invalid = () =>
    new AppError(400, 'INVALID_ANSWER', 'That answer is not valid for this question.');

  switch (question.type) {
    case 'MCQ':
    case 'TRUE_FALSE':
    case 'POLL': {
      const validIds = new Set((question.options || []).map((option) => option.id));
      if (optionIds.length !== 1 || !validIds.has(optionIds[0])) throw invalid();
      return { optionIds: [optionIds[0]], text: '', sliderValue: null };
    }
    case 'MULTI': {
      const validIds = new Set((question.options || []).map((option) => option.id));
      const unique = [...new Set(optionIds)];
      if (unique.length < 1 || unique.length > 4) throw invalid();
      if (unique.some((id) => !validIds.has(id))) throw invalid();
      return { optionIds: unique, text: '', sliderValue: null };
    }
    case 'TYPE_ANSWER': {
      const trimmed = text.trim();
      if (!trimmed || trimmed.length > 60) throw invalid();
      return { optionIds: [], text: trimmed, sliderValue: null };
    }
    case 'SLIDER': {
      const slider = question.slider || {};
      if (!Number.isFinite(sliderValue)) throw invalid();
      if (sliderValue < Number(slider.min) || sliderValue > Number(slider.max)) throw invalid();
      return { optionIds: [], text: '', sliderValue };
    }
    default:
      throw invalid();
  }
};

/** Is this answer fully correct? Polls return null (no correctness). */
export const isCorrectAnswer = (question, answer) => {
  if (isPoll(question)) return null;

  switch (question.type) {
    case 'MCQ':
    case 'TRUE_FALSE': {
      const correctIds = getCorrectOptionIds(question);
      return (
        correctIds.length === 1 &&
        answer.optionIds?.length === 1 &&
        answer.optionIds[0] === correctIds[0]
      );
    }
    case 'MULTI': {
      const correctIds = getCorrectOptionIds(question);
      const chosen = [...new Set(answer.optionIds || [])];
      return (
        correctIds.length > 0 &&
        chosen.length === correctIds.length &&
        correctIds.every((id) => chosen.includes(id))
      );
    }
    case 'TYPE_ANSWER': {
      const normalized = normalizeText(answer.text);
      return (question.acceptedAnswers || []).some(
        (accepted) => normalizeText(accepted) === normalized,
      );
    }
    case 'SLIDER': {
      const slider = question.slider || {};
      const value = Number(answer.sliderValue);
      return (
        Number.isFinite(value) &&
        Math.abs(value - Number(slider.correctValue)) <= Number(slider.tolerance)
      );
    }
    default:
      return false;
  }
};

/**
 * Full scoring for one answer.
 * @returns {{correct: boolean|null, points:number, speedPoints:number,
 *            streakBonus:number, streak:number, ratio:number|null, responseMs:number}}
 */
export const computeAnswerResult = ({
  question,
  answer,
  responseMs,
  streak = 0,
}) => {
  const timeLimitMs = Number(question.timeLimitSec) * 1000;
  const safeResponse = clamp(Number(responseMs) || 0, 0, timeLimitMs);
  const poll = isPoll(question);
  const correct = poll ? null : isCorrectAnswer(question, answer);
  const basePoints = 1000 * Number(question.pointsMultiplier || 0);
  const speedFactor = 1 - (safeResponse / timeLimitMs) / 2;

  let ratio = null;
  let speedPoints = 0;

  if (question.type === 'MULTI') {
    // Partial credit applies even when the selection is not an exact match.
    // The `correct` flag (and therefore the streak) still requires an exact match.
    const correctIds = getCorrectOptionIds(question);
    const totalCorrect = correctIds.length || 1;
    const chosen = new Set(answer.optionIds || []);
    const correctChosen = correctIds.filter((id) => chosen.has(id)).length;
    const wrongChosen = [...chosen].filter((id) => !correctIds.includes(id)).length;
    ratio = clamp((correctChosen - wrongChosen) / totalCorrect, 0, 1);
    speedPoints = Math.round(basePoints * speedFactor * ratio);
  } else if (correct) {
    speedPoints = Math.round(basePoints * speedFactor);
  }

  const newStreak = poll ? streak : correct ? streak + 1 : 0;
  const streakBonus =
    correct && newStreak >= 2 ? Math.min(100 * (newStreak - 1), 500) : 0;

  return {
    correct,
    points: speedPoints + streakBonus,
    speedPoints,
    streakBonus,
    streak: newStreak,
    ratio,
    responseMs: safeResponse,
  };
};

/** Per-question distribution + stats written at REVEAL. */
export const computeQuestionStat = ({ question, answers }) => {
  const list = answers || [];
  const answeredCount = list.length;
  const correctCount = list.filter((answer) => answer.correct === true).length;
  const accuracy = isPoll(question) || answeredCount === 0
    ? null
    : correctCount / answeredCount;
  const avgResponseMs = answeredCount
    ? Math.round(
        list.reduce((total, answer) => total + (Number(answer.responseMs) || 0), 0) /
          answeredCount,
      )
    : 0;

  let distribution = [];

  if (['MCQ', 'MULTI', 'TRUE_FALSE', 'POLL'].includes(question.type)) {
    const counts = new Map((question.options || []).map((option) => [option.id, 0]));
    list.forEach((answer) => {
      (answer.optionIds || []).forEach((id) => {
        if (counts.has(id)) counts.set(id, counts.get(id) + 1);
      });
    });
    distribution = (question.options || []).map((option) => ({
      key: option.id,
      count: counts.get(option.id) || 0,
      isCorrect: question.type === 'POLL' ? false : Boolean(option.isCorrect),
    }));
  } else if (question.type === 'SLIDER') {
    const slider = question.slider || {};
    const min = Number(slider.min) || 0;
    const max = Number(slider.max) || 100;
    const range = max - min || 1;
    const buckets = Array.from({ length: 10 }, (_, index) => {
      const start = min + (range * index) / 10;
      return { key: String(Math.round(start * 100) / 100), count: 0, isCorrect: false };
    });
    const correctValue = Number(slider.correctValue);
    const correctBucket = clamp(Math.floor(((correctValue - min) / range) * 10), 0, 9);
    if (Number.isFinite(correctValue)) buckets[correctBucket].isCorrect = true;

    list.forEach((answer) => {
      const value = Number(answer.sliderValue);
      if (!Number.isFinite(value)) return;
      const bucket = clamp(Math.floor(((value - min) / range) * 10), 0, 9);
      buckets[bucket].count += 1;
    });
    distribution = buckets;
  } else if (question.type === 'TYPE_ANSWER') {
    const counts = new Map();
    list.forEach((answer) => {
      const key = normalizeText(answer.text);
      if (key) counts.set(key, (counts.get(key) || 0) + 1);
    });
    distribution = [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([key, count]) => ({ key, count, isCorrect: false }));
  }

  return {
    qIndex: Number.isInteger(question.qIndex) ? question.qIndex : 0,
    answeredCount,
    correctCount,
    accuracy,
    avgResponseMs,
    distribution,
  };
};

const joinedAtValue = (player) => new Date(player.joinedAt || 0).getTime();

/** Deterministic ordering: score, then total response time, then join time. */
export const sortPlayersByRank = (players) =>
  [...players].sort(
    (a, b) =>
      Number(b.score || 0) - Number(a.score || 0) ||
      Number(a.totalResponseMs || 0) - Number(b.totalResponseMs || 0) ||
      joinedAtValue(a) - joinedAtValue(b),
  );

export const rankPlayers = (players) =>
  sortPlayersByRank(players).map((player, index) => ({ ...player, rank: index + 1 }));

/** Team score = average of member scores (all members, including zero). */
export const computeTeamScores = (players, teams = []) => {
  const byTeam = new Map(teams.map((team) => [team.id, []]));
  players.forEach((player) => {
    if (!player.teamId) return;
    if (!byTeam.has(player.teamId)) byTeam.set(player.teamId, []);
    byTeam.get(player.teamId).push(player);
  });

  return [...byTeam.entries()]
    .map(([teamId, members]) => {
      const meta = teams.find((team) => team.id === teamId) || {
        id: teamId,
        name: teamId,
        color: '#46178F',
      };
      const totalScore = members.reduce((total, member) => total + (member.score || 0), 0);
      return {
        teamId,
        name: meta.name,
        color: meta.color,
        memberCount: members.length,
        totalScore,
        score: members.length ? Math.round(totalScore / members.length) : 0,
      };
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.totalScore - a.totalScore ||
        a.name.localeCompare(b.name),
    );
};
