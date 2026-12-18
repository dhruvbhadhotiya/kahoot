import { AppError } from '../utils/AppError.js';
import {
  computeAnswerResult,
  computeQuestionStat,
  computeResponseMs,
  computeTeamScores,
  getCorrectOptionIds,
  sortPlayersByRank,
  validateAnswerForQuestion,
} from '../services/scoring.service.js';

const DEFAULT_CONFIG = {
  previewMs: 900,
  graceMs: 500,
  autoAdvanceMs: 5000,
};

const noop = () => {};

/**
 * Server-authoritative live game. No socket.io imports: events go through an
 * injected emitter, timers and clock are injectable for tests.
 *
 * Emitter contract:
 *   emitToAll(event, payload)
 *   emitToPlayers(event, payload)
 *   emitToHost(event, payload)
 *   emitToPlayer(playerId, event, payload)
 */
export class LiveGame {
  constructor({
    gameId,
    quizId,
    pin,
    hostId,
    quizTitle,
    questions,
    teams = [],
    teamMode = false,
    showQuestionToPlayers = false,
    hooks = {},
    emitter,
    now = () => Date.now(),
    setTimer = setTimeout,
    clearTimer = clearTimeout,
    config = {},
  }) {
    if (!gameId || !quizId) throw new Error('LiveGame requires gameId and quizId.');
    if (!Array.isArray(questions) || questions.length === 0) {
      throw new Error('LiveGame requires at least one question.');
    }

    this.id = String(gameId);
    this.quizId = String(quizId);
    this.pin = String(pin);
    this.hostId = String(hostId);
    this.quizTitle = quizTitle;
    this.questions = questions;
    this.teams = teams;
    this.teamMode = Boolean(teamMode);
    this.showQuestionToPlayers = Boolean(showQuestionToPlayers);

    this.phase = 'LOBBY';
    this.status = 'LOBBY';
    this.paused = false;
    this.pauseReason = null;
    this.locked = false;
    this.currentIndex = -1;

    this.releasedAt = null;
    this.endsAt = null;
    this.phaseEndsAt = null;
    this.timer = null;
    this.pauseStartedAt = null;

    this.startedAt = null;
    this.endedAt = null;

    this.players = new Map();
    this.answers = new Map();
    this.prevRanks = new Map();
    this.hostSockets = new Set();

    this.lastReveal = null;
    this.lastPodium = null;

    this.config = { ...DEFAULT_CONFIG, ...config };
    this.hooks = hooks;
    this.emitter = emitter;
    this.now = now;
    this.setTimer = setTimer;
    this.clearTimer = clearTimer;
  }

  // ------------------------------------------------------------------ events

  emitToAll(event, payload) {
    this.emitter?.emitToAll?.(event, payload);
  }

  emitToPlayers(event, payload) {
    this.emitter?.emitToPlayers?.(event, payload);
  }

  emitToHost(event, payload) {
    this.emitter?.emitToHost?.(event, payload);
  }

  emitToPlayer(playerId, event, payload) {
    this.emitter?.emitToPlayer?.(playerId, event, payload);
  }

  lobbyPayload() {
    return {
      players: sortPlayersByRank(this.activePlayers()).map((player) => ({
        playerId: player.playerId,
        nickname: player.nickname,
        teamId: player.teamId,
        connected: player.connected,
      })),
      count: this.activePlayers().length,
      locked: this.locked,
    };
  }

  emitLobby() {
    this.emitToAll('lobby:players', this.lobbyPayload());
  }

  // ----------------------------------------------------------------- players

  addPlayer({ playerId, nickname, teamId = null, joinedAt = null }) {
    const id = String(playerId);
    const existing = this.players.get(id);
    if (existing) {
      existing.connected = true;
      this.emitLobby();
      return existing;
    }

    const player = {
      playerId: id,
      nickname,
      teamId,
      score: 0,
      streak: 0,
      bestStreak: 0,
      totalResponseMs: 0,
      answers: new Map(),
      connected: true,
      kicked: false,
      joinedAt: new Date(joinedAt || this.now()),
      lastResult: null,
      rank: null,
    };
    this.players.set(id, player);
    this.emitLobby();
    return player;
  }

  getPlayer(playerId) {
    return this.players.get(String(playerId)) || null;
  }

  activePlayers() {
    return [...this.players.values()].filter((player) => !player.kicked);
  }

  connectedPlayers() {
    return this.activePlayers().filter((player) => player.connected);
  }

  setConnected(playerId, connected) {
    const player = this.getPlayer(playerId);
    if (!player) return;
    const changed = player.connected !== Boolean(connected);
    player.connected = Boolean(connected);
    if (changed) {
      this.emitLobby();
      this.checkEarlyReveal();
    }
  }

  nextTeamId() {
    if (!this.teamMode || this.teams.length === 0) return null;
    const counts = new Map(this.teams.map((team) => [team.id, 0]));
    this.activePlayers().forEach((player) => {
      if (player.teamId && counts.has(player.teamId)) {
        counts.set(player.teamId, counts.get(player.teamId) + 1);
      }
    });
    return [...counts.entries()].sort((a, b) => a[1] - b[1])[0]?.[0] || null;
  }

  addHostSocket(socketId) {
    this.hostSockets.add(socketId);
    if (this.paused && this.pauseReason === 'HOST_DISCONNECTED') {
      this.resume();
    }
  }

  removeHostSocket(socketId) {
    this.hostSockets.delete(socketId);
    if (this.hostSockets.size === 0) {
      this.pause('HOST_DISCONNECTED');
    }
  }

  // ------------------------------------------------------------------ engine

  start() {
    if (this.phase !== 'LOBBY') {
      throw new AppError(409, 'INVALID_PHASE', 'This game has already started.');
    }
    if (this.activePlayers().length < 1) {
      throw new AppError(409, 'CANNOT_START', 'At least one player must join before starting.');
    }
    this.status = 'LIVE';
    this.startedAt = new Date(this.now());
    this.startQuestion(0);
  }

  startQuestion(index) {
    if (index < 0 || index >= this.questions.length) {
      throw new AppError(400, 'INVALID_QUESTION', 'That question does not exist.');
    }

    this.clearTimerFn();
    const previousRanks = this.getRanksMap();

    this.phase = 'QUESTION';
    this.currentIndex = index;
    this.answers.clear();
    this.lastReveal = null;
    this.paused = false;
    this.pauseReason = null;
    this.pauseStartedAt = null;

    this.activePlayers().forEach((player) => {
      player.lastResult = null;
    });

    this.prevRanks = new Map(
      this.activePlayers().map((player) => [
        player.playerId,
        index === 0 ? null : previousRanks.get(player.playerId) ?? null,
      ]),
    );

    const question = this.questions[index];
    this.releasedAt = this.now() + this.config.previewMs;
    this.endsAt = this.releasedAt + Number(question.timeLimitSec) * 1000;
    this.phaseEndsAt = this.endsAt;

    this.scheduleReveal();
    this.emitToHost('question:show', this.publicQuestion());
    this.emitToPlayers('question:show', this.playerQuestion());
    this.emitToHost('question:host', this.hostQuestion());
    this.emitToHost('answer:count', this.counts());

    this.hooks.onPhaseChange?.({
      phase: 'QUESTION',
      currentIndex: index,
      releasedAt: this.releasedAt,
      endsAt: this.endsAt,
    });
  }

  scheduleReveal() {
    this.clearTimerFn();
    const delay = Math.max(0, this.phaseEndsAt + this.config.graceMs - this.now());
    this.timer = this.setTimer(() => {
      this.timer = null;
      this.endQuestion('TIMER');
    }, delay);
  }

  scheduleAutoAdvance() {
    this.clearTimerFn();
    const delay = Math.max(0, this.phaseEndsAt - this.now());
    this.timer = this.setTimer(() => {
      this.timer = null;
      this.enterLeaderboard();
    }, delay);
  }

  clearTimerFn() {
    if (this.timer !== null) {
      this.clearTimer(this.timer);
      this.timer = null;
    }
  }

  submitAnswer(playerId, rawAnswer, { receivedAt = this.now(), rttMs = 0, questionIndex } = {}) {
    if (this.phase !== 'QUESTION') {
      throw new AppError(409, 'ANSWER_WINDOW_CLOSED', "Time's up — answers are closed.");
    }
    if (this.paused) {
      throw new AppError(409, 'GAME_PAUSED', 'The game is paused. Wait for the host.');
    }

    const id = String(playerId);
    const player = this.players.get(id);
    if (!player) throw new AppError(404, 'PLAYER_NOT_FOUND', 'You are not in this game.');
    if (player.kicked) throw new AppError(403, 'KICKED', 'You were removed from this game.');
    if (this.answers.has(id)) {
      throw new AppError(409, 'ALREADY_ANSWERED', 'Your first answer is final.');
    }
    if (questionIndex !== undefined && Number(questionIndex) !== this.currentIndex) {
      throw new AppError(409, 'ANSWER_WINDOW_CLOSED', 'That question is no longer open.');
    }
    if (Number(receivedAt) > this.phaseEndsAt + this.config.graceMs) {
      throw new AppError(409, 'ANSWER_WINDOW_CLOSED', "Time's up — the answer arrived too late.");
    }

    const question = this.questions[this.currentIndex];
    const answer = validateAnswerForQuestion(question, rawAnswer);
    const timeLimitMs = Number(question.timeLimitSec) * 1000;
    const responseMs = computeResponseMs({
      releasedAt: this.releasedAt,
      receivedAt,
      rttMs,
      timeLimitMs,
    });

    const result = computeAnswerResult({
      question,
      answer,
      responseMs,
      streak: player.streak,
    });

    player.score += result.points;
    player.streak = result.streak;
    player.bestStreak = Math.max(player.bestStreak, player.streak);
    player.totalResponseMs += responseMs;

    const record = {
      qIndex: this.currentIndex,
      optionIds: answer.optionIds,
      text: answer.text,
      sliderValue: answer.sliderValue,
      correct: result.correct,
      points: result.points,
      speedPoints: result.speedPoints,
      streakBonus: result.streakBonus,
      ratio: result.ratio,
      responseMs,
      answeredAt: new Date(Number(receivedAt)),
    };

    player.answers.set(this.currentIndex, record);
    this.answers.set(id, record);

    this.emitToHost('answer:count', this.counts());
    this.checkEarlyReveal();

    return { accepted: true };
  }

  checkEarlyReveal() {
    if (this.phase !== 'QUESTION' || this.paused) return;
    const connected = this.connectedPlayers();
    if (connected.length === 0) return;
    if (this.answers.size === 0) return;
    if (connected.every((player) => this.answers.has(player.playerId))) {
      this.endQuestion('ALL_ANSWERED');
    }
  }

  endQuestion(reason = 'TIMER') {
    if (this.phase !== 'QUESTION') return null;

    this.clearTimerFn();
    const question = this.questions[this.currentIndex];
    const qIndex = this.currentIndex;

    // A missed non-poll question breaks the streak.
    if (question.type !== 'POLL') {
      this.activePlayers().forEach((player) => {
        if (!this.answers.has(player.playerId)) player.streak = 0;
      });
    }

    const activeIds = new Set(this.activePlayers().map((player) => player.playerId));
    const answerList = [...this.answers.entries()]
      .filter(([playerId]) => activeIds.has(playerId))
      .map(([, answer]) => answer);

    const stat = computeQuestionStat({ question, answers: answerList });
    stat.qIndex = qIndex;

    this.phase = 'REVEAL';
    this.phaseEndsAt = null;

    const ranked = this.rankedPlayers();
    const rankMap = new Map(ranked.map((player) => [player.playerId, player.rank]));

    const reveal = {
      index: qIndex,
      total: this.questions.length,
      correctIds: getCorrectOptionIds(question),
      correctValue: question.type === 'SLIDER' ? Number(question.slider?.correctValue) : null,
      tolerance: question.type === 'SLIDER' ? Number(question.slider?.tolerance) : null,
      acceptedAnswers: question.type === 'TYPE_ANSWER' ? question.acceptedAnswers || [] : [],
      explanation: question.explanation || '',
      distribution: stat.distribution,
      answeredCount: stat.answeredCount,
      correctCount: stat.correctCount,
      accuracy: stat.accuracy,
      avgResponseMs: stat.avgResponseMs,
    };

    this.lastReveal = reveal;
    this.emitToAll('question:reveal', reveal);

    this.activePlayers().forEach((player) => {
      const answer = this.answers.get(player.playerId);
      const result = answer
        ? {
            correct: answer.correct,
            points: answer.points,
            speedPoints: answer.speedPoints,
            streakBonus: answer.streakBonus,
            totalScore: player.score,
            streak: player.streak,
            rank: rankMap.get(player.playerId) ?? null,
            answered: true,
            responseMs: answer.responseMs,
            ratio: answer.ratio,
          }
        : {
            correct: question.type === 'POLL' ? null : false,
            points: 0,
            speedPoints: 0,
            streakBonus: 0,
            totalScore: player.score,
            streak: player.streak,
            rank: rankMap.get(player.playerId) ?? null,
            answered: false,
            responseMs: null,
            ratio: null,
          };

      player.lastResult = { ...result, qIndex };
      this.emitToPlayer(player.playerId, 'answer:result', {
        ...result,
        qIndex,
        total: this.questions.length,
      });
    });

    this.hooks.onPhaseChange?.({ phase: 'REVEAL', currentIndex: qIndex, reason });
    Promise.resolve(
      this.hooks.onReveal?.({
        gameId: this.id,
        quizId: this.quizId,
        qIndex,
        stat,
        players: this.persistablePlayers(qIndex),
      }),
    ).catch(noop);

    if (qIndex < this.questions.length - 1) {
      this.phaseEndsAt = this.now() + this.config.autoAdvanceMs;
      this.scheduleAutoAdvance();
    }

    return { stat, reveal };
  }

  enterLeaderboard() {
    if (!['REVEAL', 'QUESTION'].includes(this.phase)) return null;
    this.clearTimerFn();
    this.phase = 'LEADERBOARD';
    this.phaseEndsAt = null;

    const board = this.getLeaderboard();
    this.emitToAll('leaderboard', board);
    this.hooks.onPhaseChange?.({ phase: 'LEADERBOARD', currentIndex: this.currentIndex });
    return board;
  }

  next() {
    if (this.phase === 'REVEAL') {
      if (this.currentIndex >= this.questions.length - 1) return this.enterPodium();
      return this.enterLeaderboard();
    }
    if (this.phase === 'LEADERBOARD') {
      const nextIndex = this.currentIndex + 1;
      if (nextIndex >= this.questions.length) return this.enterPodium();
      this.startQuestion(nextIndex);
      return { index: nextIndex };
    }
    if (this.phase === 'QUESTION') {
      throw new AppError(409, 'INVALID_PHASE', 'Skip the question instead of moving next.');
    }
    if (this.phase === 'PODIUM' || this.phase === 'ENDED') {
      return this.lastPodium;
    }
    throw new AppError(409, 'INVALID_PHASE', 'There is nothing to advance right now.');
  }

  skip() {
    if (this.phase !== 'QUESTION') {
      throw new AppError(409, 'INVALID_PHASE', 'Only an open question can be skipped.');
    }
    return this.endQuestion('HOST_SKIP');
  }

  enterPodium() {
    if (this.phase === 'PODIUM' || this.phase === 'ENDED') return this.lastPodium;

    if (this.phase === 'QUESTION') this.endQuestion('HOST_ENDED');
    this.clearTimerFn();
    this.phase = 'PODIUM';
    this.status = 'ENDED';
    this.endedAt = new Date(this.now());
    this.phaseEndsAt = null;

    const ranked = this.rankedPlayers();
    const top3 = ranked.slice(0, 3).map((player) => ({
      rank: player.rank,
      playerId: player.playerId,
      nickname: player.nickname,
      score: player.score,
      teamId: player.teamId,
    }));
    const teams = this.teamMode
      ? computeTeamScores(ranked, this.teams).slice(0, 3)
      : [];

    const podium = { top3, teams, totalPlayers: ranked.length };
    this.lastPodium = podium;
    this.emitToAll('game:podium', podium);

    ranked.forEach((player) => {
      const scored = [...player.answers.entries()].filter(
        ([qIndex]) => this.questions[qIndex]?.type !== 'POLL',
      );
      const correctCount = scored.filter(([, answer]) => answer.correct === true).length;
      this.emitToPlayer(player.playerId, 'player:final', {
        rank: player.rank,
        score: player.score,
        correctCount,
        accuracy: scored.length ? correctCount / scored.length : 0,
      });
    });

    this.hooks.onPhaseChange?.({ phase: 'PODIUM', currentIndex: this.currentIndex });
    Promise.resolve(
      this.hooks.onPodium?.({
        gameId: this.id,
        quizId: this.quizId,
        players: this.persistablePlayers(null),
        podium,
      }),
    ).catch(noop);

    return podium;
  }

  end() {
    if (this.phase === 'LOBBY') {
      this.phase = 'ENDED';
      this.status = 'ENDED';
      this.endedAt = new Date(this.now());
      this.hooks.onPhaseChange?.({ phase: 'ENDED', currentIndex: this.currentIndex });
      Promise.resolve(this.hooks.onAbort?.({ gameId: this.id })).catch(noop);
      this.emitToAll('game:ended', { gameId: this.id, reason: 'HOST_ENDED' });
      this.clearTimerFn();
      return;
    }

    if (this.phase === 'QUESTION') this.endQuestion('HOST_ENDED');
    if (!['PODIUM', 'ENDED'].includes(this.phase)) this.enterPodium();

    this.phase = 'ENDED';
    this.clearTimerFn();
    this.hooks.onPhaseChange?.({ phase: 'ENDED', currentIndex: this.currentIndex });
    this.emitToAll('game:ended', { gameId: this.id, reason: 'HOST_ENDED' });
  }

  setLocked(locked) {
    this.locked = Boolean(locked);
    this.emitLobby();
    return this.locked;
  }

  setShowQuestionToPlayers(enabled) {
    this.showQuestionToPlayers = Boolean(enabled);
    this.emitToAll('game:settings', {
      showQuestionToPlayers: this.showQuestionToPlayers,
    });

    if (this.phase === 'QUESTION' && this.currentIndex >= 0) {
      const question = this.questions[this.currentIndex];
      this.emitToPlayers('question:content', {
        index: this.currentIndex,
        text: this.showQuestionToPlayers ? question.text || '' : null,
        imageUrl: this.showQuestionToPlayers ? question.imageUrl || '' : null,
      });
    }
    return this.showQuestionToPlayers;
  }

  kick(playerId) {
    const player = this.getPlayer(playerId);
    if (!player) throw new AppError(404, 'PLAYER_NOT_FOUND', 'That player is not in this game.');
    player.kicked = true;
    player.connected = false;
    this.emitToPlayer(player.playerId, 'player:kicked', { reason: 'HOST_KICKED' });
    this.emitLobby();
    this.checkEarlyReveal();
    return { playerId: player.playerId, nickname: player.nickname };
  }

  // -------------------------------------------------------------- pause/resume

  pause(reason = 'HOST_PAUSED') {
    if (this.paused) return false;
    if (this.phase !== 'QUESTION' && !(this.phase === 'REVEAL' && this.timer !== null)) {
      return false;
    }

    this.paused = true;
    this.pauseReason = reason;
    this.pauseStartedAt = this.now();
    this.clearTimerFn();
    this.emitToAll('game:paused', { reason });
    return true;
  }

  resume() {
    if (!this.paused) return false;
    const delta = Math.max(0, this.now() - (this.pauseStartedAt || this.now()));

    if (this.phase === 'QUESTION') {
      this.releasedAt += delta;
      this.endsAt += delta;
      this.phaseEndsAt = this.endsAt;
    } else if (this.phase === 'REVEAL') {
      this.phaseEndsAt = Math.max(this.now(), (this.phaseEndsAt || this.now()) + delta);
    }

    this.paused = false;
    this.pauseReason = null;
    this.pauseStartedAt = null;

    if (this.phase === 'QUESTION') {
      this.scheduleReveal();
      this.emitToAll('question:time', {
        index: this.currentIndex,
        releasedAt: this.releasedAt,
        serverNow: this.now(),
        remainingMs: Math.max(0, this.endsAt - this.now()),
      });
    }
    if (this.phase === 'REVEAL') this.scheduleAutoAdvance();

    this.emitToAll('game:resumed', {});
    return true;
  }

  // ------------------------------------------------------------------ ranking

  rankedPlayers() {
    const ranked = sortPlayersByRank(this.activePlayers());
    ranked.forEach((player, index) => {
      player.rank = index + 1;
    });
    return ranked;
  }

  getRanksMap() {
    return new Map(this.rankedPlayers().map((player) => [player.playerId, player.rank]));
  }

  counts() {
    const active = this.activePlayers();
    return {
      answered: active.filter((player) => this.answers.has(player.playerId)).length,
      total: active.length,
      connected: active.filter((player) => player.connected).length,
    };
  }

  getLeaderboard() {
    const ranked = this.rankedPlayers();
    const top = ranked.slice(0, 5).map((player) => {
      const previous = this.prevRanks.get(player.playerId);
      return {
        rank: player.rank,
        playerId: player.playerId,
        nickname: player.nickname,
        score: player.score,
        teamId: player.teamId,
        delta: previous == null ? 0 : previous - player.rank,
      };
    });

    const teams = this.teamMode
      ? computeTeamScores(ranked, this.teams)
          .slice(0, 5)
          .map((team) => ({
            teamId: team.teamId,
            name: team.name,
            color: team.color,
            score: team.score,
            memberCount: team.memberCount,
          }))
      : [];

    return { top, teams, total: ranked.length };
  }

  // ----------------------------------------------------------------- payloads

  publicQuestion() {
    if (this.currentIndex < 0) return null;
    const question = this.questions[this.currentIndex];
    return {
      index: this.currentIndex,
      total: this.questions.length,
      type: question.type,
      text: question.text,
      imageUrl: question.imageUrl || '',
      options: (question.options || []).map((option) => ({
        id: option.id,
        text: option.text,
      })),
      slider:
        question.type === 'SLIDER'
          ? {
              min: Number(question.slider.min),
              max: Number(question.slider.max),
              step: Number(question.slider.step),
              unit: question.slider.unit || '',
            }
          : null,
      timeLimitSec: Number(question.timeLimitSec),
      releasedAt: this.releasedAt,
      serverNow: this.now(),
      // During the preview window the timer still reads the full limit.
      remainingMs: Math.max(
        0,
        (this.endsAt || this.now()) - Math.max(this.now(), this.releasedAt || this.now()),
      ),
    };
  }

  playerQuestion() {
    const question = this.publicQuestion();
    if (!question || this.showQuestionToPlayers) return question;
    const { text: _text, imageUrl: _imageUrl, ...hidden } = question;
    return hidden;
  }

  hostQuestion() {
    if (this.currentIndex < 0) return null;
    const question = this.questions[this.currentIndex];
    return {
      ...this.publicQuestion(),
      correctIds: getCorrectOptionIds(question),
      correctValue: question.type === 'SLIDER' ? Number(question.slider?.correctValue) : null,
      tolerance: question.type === 'SLIDER' ? Number(question.slider?.tolerance) : null,
      acceptedAnswers: question.acceptedAnswers || [],
      explanation: question.explanation || '',
    };
  }

  publicReveal() {
    return this.lastReveal;
  }

  teamFor(playerId) {
    const player = this.getPlayer(playerId);
    if (!player?.teamId) return null;
    return this.teams.find((team) => team.id === player.teamId) || null;
  }

  playerSnapshot(playerId) {
    const player = this.getPlayer(playerId);
    if (!player) throw new AppError(404, 'PLAYER_NOT_FOUND', 'You are not in this game.');

    const ranked = this.rankedPlayers();
    const rank = player.rank;
    const team = this.teamFor(player.playerId);
    const teamScores = this.teamMode ? computeTeamScores(ranked, this.teams) : [];
    const myTeamScore = team ? teamScores.find((entry) => entry.teamId === team.id) : null;

    const inQuestionPhases = ['QUESTION', 'REVEAL', 'LEADERBOARD'].includes(this.phase);
    const currentAnswer = this.answers.get(player.playerId);

    return {
      game: {
        id: this.id,
        pin: this.pin,
        quizTitle: this.quizTitle,
        status: this.status,
        phase: this.phase,
        paused: this.paused,
        pauseReason: this.pauseReason,
        locked: this.locked,
        showQuestionToPlayers: this.showQuestionToPlayers,
        teamMode: this.teamMode,
        playerCount: this.activePlayers().length,
        totalQuestions: this.questions.length,
      },
      me: {
        playerId: player.playerId,
        nickname: player.nickname,
        score: player.score,
        streak: player.streak,
        rank,
        teamId: player.teamId,
        teamName: team?.name || null,
        teamColor: team?.color || null,
        teamScore: myTeamScore?.score ?? null,
        answered: Boolean(currentAnswer),
        kicked: player.kicked,
      },
      question: inQuestionPhases ? this.playerQuestion() : null,
      myAnswer: currentAnswer
        ? {
            optionIds: currentAnswer.optionIds,
            text: currentAnswer.text,
            sliderValue: currentAnswer.sliderValue,
          }
        : null,
      reveal:
        ['REVEAL', 'LEADERBOARD'].includes(this.phase) && this.lastReveal
          ? { ...this.lastReveal, my: player.lastResult }
          : null,
      leaderboard:
        ['REVEAL', 'LEADERBOARD'].includes(this.phase) ? this.getLeaderboard() : null,
      podium: ['PODIUM', 'ENDED'].includes(this.phase) ? this.lastPodium : null,
    };
  }

  hostSnapshot() {
    const active = sortPlayersByRank(this.activePlayers());
    active.forEach((player, index) => {
      player.rank = index + 1;
    });

    return {
      game: {
        id: this.id,
        pin: this.pin,
        quizTitle: this.quizTitle,
        status: this.status,
        phase: this.phase,
        paused: this.paused,
        pauseReason: this.pauseReason,
        locked: this.locked,
        showQuestionToPlayers: this.showQuestionToPlayers,
        teamMode: this.teamMode,
        playerCount: active.length,
        totalQuestions: this.questions.length,
        currentIndex: this.currentIndex,
        startedAt: this.startedAt,
        endedAt: this.endedAt,
        teams: this.teams,
      },
      players: active.map((player) => ({
        playerId: player.playerId,
        nickname: player.nickname,
        score: player.score,
        streak: player.streak,
        teamId: player.teamId,
        connected: player.connected,
        answered: this.answers.has(player.playerId),
        rank: player.rank,
      })),
      counts: this.counts(),
      question: ['QUESTION', 'REVEAL', 'LEADERBOARD'].includes(this.phase)
        ? this.publicQuestion()
        : null,
      hostQuestion: this.phase === 'QUESTION' ? this.hostQuestion() : null,
      reveal:
        ['REVEAL', 'LEADERBOARD'].includes(this.phase) && this.lastReveal
          ? this.lastReveal
          : null,
      leaderboard:
        ['REVEAL', 'LEADERBOARD'].includes(this.phase) ? this.getLeaderboard() : null,
      podium: ['PODIUM', 'ENDED'].includes(this.phase) ? this.lastPodium : null,
    };
  }

  persistablePlayers(qIndex) {
    return this.activePlayers().map((player) => ({
      playerId: player.playerId,
      score: player.score,
      streak: player.streak,
      bestStreak: player.bestStreak,
      totalResponseMs: player.totalResponseMs,
      connected: player.connected,
      answer:
        qIndex !== null && qIndex !== undefined && player.answers.has(qIndex)
          ? { ...player.answers.get(qIndex) }
          : null,
    }));
  }
}
