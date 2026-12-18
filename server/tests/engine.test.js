import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LiveGame } from '../src/realtime/game.engine.js';

const questions = [
  {
    type: 'MCQ',
    text: 'What is a deadlock?',
    timeLimitSec: 20,
    pointsMultiplier: 1,
    options: [
      { id: 'a', text: 'A waiting cycle', isCorrect: true },
      { id: 'b', text: 'A cache miss', isCorrect: false },
    ],
  },
  {
    type: 'TRUE_FALSE',
    text: 'Ordering resources prevents deadlocks.',
    timeLimitSec: 20,
    pointsMultiplier: 1,
    options: [
      { id: 'a', text: 'True', isCorrect: true },
      { id: 'b', text: 'False', isCorrect: false },
    ],
  },
];

const teams = [
  { id: 'red', name: 'Red', color: '#E21B3C' },
  { id: 'blue', name: 'Blue', color: '#1368CE' },
];

function createGame(overrides = {}) {
  const events = [];
  const emitter = {
    emitToAll: (event, payload) => events.push({ to: 'all', event, payload }),
    emitToPlayers: (event, payload) => events.push({ to: 'players', event, payload }),
    emitToHost: (event, payload) => events.push({ to: 'host', event, payload }),
    emitToPlayer: (playerId, event, payload) =>
      events.push({ to: 'player', playerId, event, payload }),
  };

  const game = new LiveGame({
    gameId: 'game-1',
    quizId: 'quiz-1',
    pin: '482913',
    hostId: 'host-1',
    quizTitle: 'Deadlocks',
    questions,
    teams,
    teamMode: true,
    emitter,
    config: { previewMs: 0, graceMs: 500, autoAdvanceMs: 5000 },
    ...overrides,
  });

  game.addPlayer({ playerId: 'p1', nickname: 'Aditya', teamId: 'red' });
  game.addPlayer({ playerId: 'p2', nickname: 'Meera', teamId: 'blue' });

  return { game, events };
}

const lastEvent = (events, event, playerId) =>
  [...events].reverse().find(
    (entry) => entry.event === event && (playerId ? entry.playerId === playerId : true),
  );

const expectCode = (fn, code) => {
  try {
    fn();
    throw new Error('Expected an error');
  } catch (error) {
    expect(error.code).toBe(code);
  }
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-01T10:00:00Z'));
});

afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
});

describe('game phases', () => {
  it('runs LOBBY → QUESTION → REVEAL → LEADERBOARD → QUESTION', () => {
    const { game } = createGame();
    expect(game.phase).toBe('LOBBY');

    game.start();
    expect(game.phase).toBe('QUESTION');
    expect(game.currentIndex).toBe(0);
    expect(game.releasedAt).toBe(Date.now());

    game.submitAnswer('p1', { optionIds: ['a'] }, { receivedAt: Date.now() + 4200 });
    expect(game.phase).toBe('QUESTION');

    game.submitAnswer('p2', { optionIds: ['a'] }, { receivedAt: Date.now() + 12000 });
    // Both connected players answered → early reveal.
    expect(game.phase).toBe('REVEAL');

    game.next();
    expect(game.phase).toBe('LEADERBOARD');

    game.next();
    expect(game.phase).toBe('QUESTION');
    expect(game.currentIndex).toBe(1);
  });

  it('awards 895 and 700 for 4.2s and 12s on a 20s question', () => {
    const { game } = createGame();
    game.start();
    game.submitAnswer('p1', { optionIds: ['a'] }, { receivedAt: Date.now() + 4200 });
    game.submitAnswer('p2', { optionIds: ['a'] }, { receivedAt: Date.now() + 12000 });

    expect(game.getPlayer('p1').score).toBe(895);
    expect(game.getPlayer('p2').score).toBe(700);
  });

  it('adds the streak bonus on the second correct answer', () => {
    const { game } = createGame();
    game.start();
    game.submitAnswer('p1', { optionIds: ['a'] }, { receivedAt: Date.now() + 0 });
    game.submitAnswer('p2', { optionIds: ['b'] }, { receivedAt: Date.now() + 1000 });
    game.next();
    game.next();

    game.submitAnswer('p1', { optionIds: ['a'] }, { receivedAt: Date.now() + 0 });
    expect(game.getPlayer('p1').score).toBe(2100); // 1000 + 1000 + 100 bonus
    expect(game.getPlayer('p1').streak).toBe(2);
  });

  it('starts the next question from LEADERBOARD', () => {
    const { game, events } = createGame();
    game.start();
    game.submitAnswer('p1', { optionIds: ['a'] }, { receivedAt: Date.now() + 1000 });
    game.submitAnswer('p2', { optionIds: ['a'] }, { receivedAt: Date.now() + 1000 });
    game.next();
    game.next();

    const shows = events.filter(
      (entry) => entry.to === 'players' && entry.event === 'question:show',
    );
    expect(shows).toHaveLength(2);
    expect(shows[1].payload.index).toBe(1);
  });

  it('rejects a late answer after the grace window', () => {
    const { game } = createGame();
    game.start();
    game.setConnected('p2', false);

    const endsAt = game.endsAt;
    expectCode(
      () =>
        game.submitAnswer(
          'p1',
          { optionIds: ['a'] },
          { receivedAt: endsAt + 501 },
        ),
      'ANSWER_WINDOW_CLOSED',
    );
  });

  it('reveals when the timer ends', () => {
    const { game } = createGame();
    game.start();
    // p2 stays connected but never answers, so there is no early reveal.
    game.submitAnswer('p1', { optionIds: ['a'] }, { receivedAt: Date.now() + 1000 });
    expect(game.phase).toBe('QUESTION');

    vi.advanceTimersByTime(20000 + 500);
    expect(game.phase).toBe('REVEAL');
  });

  it('auto-advances REVEAL → LEADERBOARD after 5 seconds', () => {
    const { game } = createGame();
    game.start();
    game.submitAnswer('p1', { optionIds: ['a'] }, { receivedAt: Date.now() + 1000 });
    game.submitAnswer('p2', { optionIds: ['a'] }, { receivedAt: Date.now() + 1000 });
    expect(game.phase).toBe('REVEAL');

    vi.advanceTimersByTime(5000);
    expect(game.phase).toBe('LEADERBOARD');
  });

  it('reveals early only when every connected player has answered', () => {
    const { game } = createGame();
    game.start();
    game.submitAnswer('p1', { optionIds: ['a'] }, { receivedAt: Date.now() + 1000 });
    expect(game.phase).toBe('QUESTION');

    game.submitAnswer('p2', { optionIds: ['b'] }, { receivedAt: Date.now() + 2000 });
    expect(game.phase).toBe('REVEAL');
  });

  it('ignores disconnected players for the early-reveal check', () => {
    const { game } = createGame();
    game.start();
    game.setConnected('p2', false);
    game.submitAnswer('p1', { optionIds: ['a'] }, { receivedAt: Date.now() + 1000 });
    expect(game.phase).toBe('REVEAL');
  });

  it('freezes and restores the timer across pause/resume', () => {
    const { game } = createGame();
    game.start();
    vi.advanceTimersByTime(5000);
    const endsAtBefore = game.endsAt;

    expect(game.pause('HOST_PAUSED')).toBe(true);
    vi.advanceTimersByTime(10000);
    expect(game.resume()).toBe(true);

    expect(game.endsAt).toBe(endsAtBefore + 10000);
    expect(game.endsAt - Date.now()).toBe(15000);
  });

  it('pauses when the last host socket disconnects and resumes on reconnect', () => {
    const { game } = createGame();
    game.start();
    game.addHostSocket('socket-1');
    game.removeHostSocket('socket-1');
    expect(game.paused).toBe(true);
    expect(game.pauseReason).toBe('HOST_DISCONNECTED');

    game.addHostSocket('socket-2');
    expect(game.paused).toBe(false);
  });

  it('rejects a duplicate answer without changing the score', () => {
    const { game } = createGame();
    game.start();
    game.submitAnswer('p1', { optionIds: ['a'] }, { receivedAt: Date.now() + 1000 });
    const score = game.getPlayer('p1').score;
    expectCode(
      () => game.submitAnswer('p1', { optionIds: ['a'] }, { receivedAt: Date.now() + 2000 }),
      'ALREADY_ANSWERED',
    );
    expect(game.getPlayer('p1').score).toBe(score);
  });

  it('skips a question and enters REVEAL', () => {
    const { game } = createGame();
    game.start();
    game.skip();
    expect(game.phase).toBe('REVEAL');
  });

  it('kicks a player and blocks their answers', () => {
    const { game, events } = createGame();
    game.start();
    game.kick('p2');
    expect(game.activePlayers().map((player) => player.playerId)).toEqual(['p1']);
    expect(lastEvent(events, 'player:kicked', 'p2')).toBeTruthy();
    expectCode(
      () => game.submitAnswer('p2', { optionIds: ['a'] }, { receivedAt: Date.now() }),
      'KICKED',
    );
  });

  it('builds a podium and final ranks', () => {
    const { game, events } = createGame();
    game.start();
    game.submitAnswer('p1', { optionIds: ['a'] }, { receivedAt: Date.now() + 1000 });
    game.submitAnswer('p2', { optionIds: ['b'] }, { receivedAt: Date.now() + 1000 });
    game.next();
    game.next();
    game.submitAnswer('p1', { optionIds: ['a'] }, { receivedAt: Date.now() + 1000 });
    game.submitAnswer('p2', { optionIds: ['a'] }, { receivedAt: Date.now() + 1000 });
    game.next(); // last reveal -> podium

    expect(game.phase).toBe('PODIUM');
    expect(game.status).toBe('ENDED');
    const podium = lastEvent(events, 'game:podium');
    expect(podium).toBeTruthy();
    expect(podium.payload.top3[0].nickname).toBe('Aditya');
    // Q1: 975 at 1s. Q2: 975 at 1s + 100 streak bonus.
    expect(podium.payload.top3[0].score).toBe(2050);
    expect(game.playerSnapshot('p1').podium.top3).toHaveLength(2);
    expect(game.playerSnapshot('p1').reveal).toBeNull();
  });

  it('averages team scores in the leaderboard', () => {
    const { game } = createGame();
    game.start();
    game.submitAnswer('p1', { optionIds: ['a'] }, { receivedAt: Date.now() + 0 });
    game.submitAnswer('p2', { optionIds: ['a'] }, { receivedAt: Date.now() + 10000 });
    game.endQuestion('HOST_SKIP');
    game.enterLeaderboard();

    const board = game.getLeaderboard();
    expect(board.top).toHaveLength(2);
    expect(board.teams[0]).toMatchObject({ name: 'Red', score: 1000 });
    expect(board.teams[1]).toMatchObject({ name: 'Blue', score: 750 });
  });
});

describe('snapshots and leaks', () => {
  it('defaults to hiding the question on student screens and broadcasts visibility changes', () => {
    const { game, events } = createGame();
    expect(game.playerSnapshot('p1').game.showQuestionToPlayers).toBe(false);
    expect(game.hostSnapshot().game.showQuestionToPlayers).toBe(false);

    game.start();

    const playerShow = events.find(
      (entry) => entry.to === 'players' && entry.event === 'question:show',
    );
    const hostShow = events.find(
      (entry) => entry.to === 'host' && entry.event === 'question:show',
    );
    expect(playerShow.payload).not.toHaveProperty('text');
    expect(playerShow.payload).not.toHaveProperty('imageUrl');
    expect(hostShow.payload.text).toBe('What is a deadlock?');
    expect(game.playerSnapshot('p1').question).not.toHaveProperty('text');
    expect(game.playerSnapshot('p1').question).not.toHaveProperty('imageUrl');
    expect(game.hostSnapshot().question.text).toBe('What is a deadlock?');

    expect(game.setShowQuestionToPlayers(true)).toBe(true);
    expect(game.playerSnapshot('p1').game.showQuestionToPlayers).toBe(true);
    expect(game.hostSnapshot().game.showQuestionToPlayers).toBe(true);
    expect(game.playerSnapshot('p1').question.text).toBe('What is a deadlock?');
    expect(lastEvent(events, 'game:settings')).toMatchObject({
      to: 'all',
      payload: { showQuestionToPlayers: true },
    });
    expect(lastEvent(events, 'question:content')).toMatchObject({
      to: 'players',
      payload: {
        index: 0,
        text: 'What is a deadlock?',
        imageUrl: '',
      },
    });

    // Toggling mid-question does not disturb the active timer or answers.
    const endsAt = game.endsAt;
    game.submitAnswer('p1', { optionIds: ['a'] }, { receivedAt: Date.now() + 1000 });
    expect(game.setShowQuestionToPlayers(false)).toBe(false);
    expect(game.endsAt).toBe(endsAt);
    expect(game.phase).toBe('QUESTION');
    expect(game.playerSnapshot('p1').game.showQuestionToPlayers).toBe(false);
    expect(game.playerSnapshot('p1').question).not.toHaveProperty('text');
    expect(lastEvent(events, 'question:content')).toMatchObject({
      to: 'players',
      payload: { index: 0, text: null, imageUrl: null },
    });
  });

  it('sends full question content to players when the host opts in before starting', () => {
    const { game, events } = createGame();
    game.setShowQuestionToPlayers(true);
    game.start();

    const playerShows = events.filter(
      (entry) => entry.to === 'players' && entry.event === 'question:show',
    );
    expect(playerShows).toHaveLength(1);
    expect(playerShows[0].payload.text).toBe('What is a deadlock?');
    expect(game.playerSnapshot('p1').question.text).toBe('What is a deadlock?');
  });

  it('never sends correct option flags in a player question payload', () => {
    const { game } = createGame();
    game.start();
    const snapshot = game.playerSnapshot('p1');
    expect(snapshot.question.options).toEqual([
      { id: 'a', text: 'A waiting cycle' },
      { id: 'b', text: 'A cache miss' },
    ]);
    expect(JSON.stringify(snapshot)).not.toContain('isCorrect');
    expect(JSON.stringify(snapshot)).not.toContain('acceptedAnswers');
  });

  it('shows the host the correct answer during a question', () => {
    const { game } = createGame();
    game.start();
    const host = game.hostSnapshot();
    expect(host.hostQuestion.correctIds).toEqual(['a']);
  });

  it('restores the current question with remaining time for a reconnecting player', () => {
    const { game } = createGame();
    game.start();
    vi.advanceTimersByTime(5000);
    const snapshot = game.playerSnapshot('p2');
    expect(snapshot.game.phase).toBe('QUESTION');
    expect(snapshot.question.index).toBe(0);
    expect(snapshot.question.remainingMs).toBe(15000);
    expect(snapshot.me.answered).toBe(false);
  });

  it('restores the reveal and leaderboard after reconnecting', () => {
    const { game } = createGame();
    game.start();
    game.submitAnswer('p1', { optionIds: ['a'] }, { receivedAt: Date.now() + 1000 });
    game.submitAnswer('p2', { optionIds: ['b'] }, { receivedAt: Date.now() + 1000 });

    const revealSnapshot = game.playerSnapshot('p1');
    expect(revealSnapshot.game.phase).toBe('REVEAL');
    expect(revealSnapshot.reveal.correctIds).toEqual(['a']);
    expect(revealSnapshot.reveal.my.correct).toBe(true);
    expect(revealSnapshot.reveal.my.points).toBeGreaterThan(0);

    game.next();
    const boardSnapshot = game.playerSnapshot('p1');
    expect(boardSnapshot.game.phase).toBe('LEADERBOARD');
    expect(boardSnapshot.leaderboard.top[0].nickname).toBe('Aditya');
    expect(boardSnapshot.me.rank).toBe(1);
  });

  it('restores the podium and personal final rank', () => {
    const { game, events } = createGame({ questions: [questions[0]] });
    game.start();
    game.submitAnswer('p1', { optionIds: ['a'] }, { receivedAt: Date.now() + 1000 });
    game.submitAnswer('p2', { optionIds: ['a'] }, { receivedAt: Date.now() + 2000 });
    game.next();

    const snapshot = game.playerSnapshot('p1');
    expect(snapshot.game.phase).toBe('PODIUM');
    expect(snapshot.podium.top3).toHaveLength(2);
    expect(snapshot.me.rank).toBe(1);
    expect(lastEvent(events, 'player:final', 'p1')).toBeTruthy();
    expect(lastEvent(events, 'player:final', 'p2')).toBeTruthy();
  });
});
