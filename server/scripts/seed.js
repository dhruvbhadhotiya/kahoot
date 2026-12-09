import bcrypt from 'bcryptjs';
import { pathToFileURL } from 'node:url';
import { User } from '../src/models/user.model.js';
import { Quiz } from '../src/models/quiz.model.js';
import { Game } from '../src/models/game.model.js';
import { Player } from '../src/models/player.model.js';
import { AiJob } from '../src/models/aijob.model.js';
import { ROLES, TEAM_PRESETS } from '../src/config/constants.js';
import { computeAnswerResult, computeQuestionStat } from '../src/services/scoring.service.js';
import { generatePlayerToken, hashToken } from '../src/utils/pin.js';

export const DEMO_USERS = [
  {
    name: 'Admin',
    email: 'admin@demo.com',
    password: 'Admin@123',
    role: ROLES.ADMIN,
  },
  {
    name: 'Ms. Sharma',
    email: 'host1@demo.com',
    password: 'Host@123',
    role: ROLES.HOST,
  },
  {
    name: 'Mr. Rao',
    email: 'host2@demo.com',
    password: 'Host@123',
    role: ROLES.HOST,
  },
];

const OPTION_IDS = ['a', 'b', 'c', 'd'];

const option = (text, correct = false, index = 0) => ({
  id: OPTION_IDS[index],
  text,
  isCorrect: correct,
});

const mcq = (text, options, correctIndexes, time = 20, points = 1) => ({
  type: 'MCQ',
  text,
  options: options.map((label, index) => option(label, correctIndexes.includes(index), index)),
  timeLimitSec: time,
  pointsMultiplier: points,
  difficulty: 'EASY',
  bloomTag: 'Remember',
  explanation: '',
});

const multi = (text, options, correctIndexes, time = 25) => ({
  type: 'MULTI',
  text,
  options: options.map((label, index) => option(label, correctIndexes.includes(index), index)),
  timeLimitSec: time,
  pointsMultiplier: 2,
  difficulty: 'MEDIUM',
  bloomTag: 'Understand',
  explanation: '',
});

const trueFalse = (text, isTrue = true, time = 15) => ({
  type: 'TRUE_FALSE',
  text,
  options: [option('True', isTrue, 0), option('False', !isTrue, 1)],
  timeLimitSec: time,
  pointsMultiplier: 1,
  difficulty: 'EASY',
  bloomTag: 'Remember',
  explanation: '',
});

const typed = (text, acceptedAnswers, time = 20) => ({
  type: 'TYPE_ANSWER',
  text,
  acceptedAnswers,
  timeLimitSec: time,
  pointsMultiplier: 1,
  difficulty: 'MEDIUM',
  bloomTag: 'Apply',
  explanation: '',
});

const poll = (text, options, time = 10) => ({
  type: 'POLL',
  text,
  options: options.map((label, index) => option(label, false, index)),
  timeLimitSec: time,
  pointsMultiplier: 0,
  difficulty: 'EASY',
  bloomTag: 'Evaluate',
  explanation: '',
});

const slider = (text, min, max, step, correctValue, tolerance, unit = '', time = 20) => ({
  type: 'SLIDER',
  text,
  slider: { min, max, step, correctValue, tolerance, unit },
  timeLimitSec: time,
  pointsMultiplier: 1,
  difficulty: 'MEDIUM',
  bloomTag: 'Apply',
  explanation: '',
});

const QUIZZES = [
  {
    owner: 'host1@demo.com',
    title: 'Operating Systems — Deadlocks',
    description: 'Deadlock basics, necessary conditions, prevention and a quick poll.',
    subject: 'Computer Science',
    visibility: 'PRIVATE',
    questions: [
      mcq(
        'What is a deadlock?',
        ['A cycle of processes waiting on each other', 'A CPU cache miss', 'A page fault'],
        [0],
        20,
      ),
      multi(
        'Which conditions are required for a deadlock?',
        ['Mutual exclusion', 'Circular wait', 'Preemption', 'Hold and wait'],
        [0, 1, 3],
        30,
      ),
      trueFalse('Ordering resources can prevent deadlocks.'),
      typed('Name the state where processes wait forever.', ['deadlock', 'dead lock'], 25),
      slider('What percentage of CPU time is wasted by context switching?', 0, 100, 1, 50, 10, '%'),
      poll('Which topic should we revise next?', ['Scheduling', 'Memory', 'File systems']),
    ],
  },
  {
    owner: 'host1@demo.com',
    title: 'World Capitals Warm-up',
    description: 'Five capitals to wake the room up before the main quiz.',
    subject: 'Geography',
    visibility: 'PUBLIC',
    questions: [
      mcq('What is the capital of Japan?', ['Tokyo', 'Kyoto', 'Osaka'], [0], 15),
      mcq('What is the capital of France?', ['Lyon', 'Paris', 'Marseille'], [1], 15),
      mcq('What is the capital of Australia?', ['Sydney', 'Melbourne', 'Canberra'], [2], 15),
      mcq('What is the capital of Brazil?', ['Brasília', 'Rio de Janeiro', 'São Paulo'], [0], 15),
      mcq('What is the capital of Canada?', ['Toronto', 'Ottawa', 'Vancouver'], [1], 15),
    ],
  },
  {
    owner: 'host1@demo.com',
    title: 'Science Rapid Fire',
    description: 'A mixed-format science round with a poll and a slider.',
    subject: 'Science',
    visibility: 'PUBLIC',
    questions: [
      mcq('Which planet is known as the Red Planet?', ['Mars', 'Venus', 'Jupiter'], [0], 15),
      trueFalse('Water boils at 100°C at sea level.'),
      typed('Which gas do plants absorb during photosynthesis?', ['carbon dioxide', 'co2'], 20),
      slider("What percentage of Earth's surface is covered by water?", 0, 100, 1, 71, 3, '%'),
      poll('Which topic should we revise next?', ['Space', 'Chemistry', 'Biology']),
    ],
  },
  {
    owner: 'host2@demo.com',
    title: 'Space: True or False',
    description: 'A quick true/false round about the solar system.',
    subject: 'Science',
    visibility: 'PUBLIC',
    questions: [
      trueFalse('The Sun is a star.'),
      trueFalse('The Moon is a planet.', false),
      trueFalse('Jupiter is the largest planet in the solar system.'),
      trueFalse('Sound travels through the vacuum of space.', false),
      trueFalse('Pluto is classified as a planet today.', false),
    ],
  },
  {
    owner: 'host2@demo.com',
    title: 'Chemistry Short Answers',
    description: 'Type the term — accepted variants are normalised.',
    subject: 'Chemistry',
    visibility: 'PRIVATE',
    questions: [
      typed('What is the chemical formula for water?', ['h2o', 'H2O'], 20),
      typed('Which gas do plants absorb?', ['carbon dioxide', 'co2'], 20),
      typed('What is the pH of neutral water at room temperature?', ['7', 'seven'], 20),
      typed('What is the chemical symbol for gold?', ['au', 'Au'], 20),
    ],
  },
  {
    owner: 'host1@demo.com',
    title: 'Study Habits Poll',
    description: 'Opinions and reflection — no correct answer for the poll.',
    subject: 'Life Skills',
    visibility: 'PUBLIC',
    questions: [
      poll('How many hours do you study on a school night?', ['0–1', '2–3', '4+'], 10),
      slider('How many hours of sleep do you get on average?', 0, 12, 1, 8, 1, 'hours'),
      multi(
        'Which of these are good study habits?',
        ['Spaced repetition', 'Active recall', 'All-night cramming', 'Regular breaks'],
        [0, 1, 3],
        25,
      ),
      trueFalse('Cramming the night before is the most effective long-term strategy.', false),
    ],
  },
];

const GAME_FIXTURES = [
  {
    pin: '900101',
    quizTitle: 'Science Rapid Fire',
    players: 12,
    teamMode: false,
    daysAgo: 1,
  },
  {
    pin: '900102',
    quizTitle: 'World Capitals Warm-up',
    players: 8,
    teamMode: true,
    daysAgo: 2,
  },
  {
    pin: '900103',
    quizTitle: 'Operating Systems — Deadlocks',
    players: 15,
    teamMode: false,
    daysAgo: 3,
  },
];

const PLAYER_NAMES = [
  'Aditya',
  'Meera',
  'Kunal',
  'Sara',
  'Rohan',
  'Isha',
  'Vikram',
  'Ananya',
  'Dev',
  'Nisha',
  'Arjun',
  'Priya',
  'Kabir',
  'Tara',
  'Neil',
];

const simulatePlayer = ({ quiz, playerIndex, gameIndex, teamId, startedAt }) => {
  const nickname = PLAYER_NAMES[playerIndex % PLAYER_NAMES.length];
  let score = 0;
  let streak = 0;
  let bestStreak = 0;
  let totalResponseMs = 0;
  const answers = [];

  quiz.questions.forEach((questionDoc, qIndex) => {
    const question = questionDoc.toObject ? questionDoc.toObject() : questionDoc;
    const correctIds = (question.options || [])
      .filter((option) => option.isCorrect)
      .map((option) => option.id);
    const wrongIds = (question.options || [])
      .filter((option) => !option.isCorrect)
      .map((option) => option.id);
    const quality = (playerIndex * 5 + qIndex * 3 + gameIndex * 7) % 10;
    const wantsCorrect = quality > 2;
    let answer = { optionIds: [], text: '', sliderValue: null };

    if (question.type === 'MCQ' || question.type === 'TRUE_FALSE') {
      answer.optionIds = [wantsCorrect ? correctIds[0] : wrongIds[0] || correctIds[0]];
    } else if (question.type === 'MULTI') {
      answer.optionIds = wantsCorrect
        ? correctIds
        : correctIds.slice(0, 1);
    } else if (question.type === 'POLL') {
      answer.optionIds = [
        question.options[(playerIndex + qIndex) % question.options.length].id,
      ];
    } else if (question.type === 'TYPE_ANSWER') {
      answer.text = wantsCorrect ? question.acceptedAnswers[0] : 'not quite';
    } else if (question.type === 'SLIDER') {
      answer.sliderValue = wantsCorrect
        ? Number(question.slider.correctValue)
        : Number(question.slider.min);
    }

    const timeLimitMs = Number(question.timeLimitSec) * 1000;
    const responseMs =
      350 + ((playerIndex * 317 + qIndex * 211 + gameIndex * 97) % Math.max(1000, timeLimitMs - 700));
    const result = computeAnswerResult({ question, answer, responseMs, streak });

    score += result.points;
    streak = result.streak;
    bestStreak = Math.max(bestStreak, streak);
    totalResponseMs += responseMs;

    answers.push({
      qIndex,
      optionIds: answer.optionIds,
      text: answer.text,
      sliderValue: answer.sliderValue,
      correct: result.correct,
      points: result.points,
      streakBonus: result.streakBonus,
      responseMs,
      answeredAt: new Date(startedAt.getTime() + qIndex * 8000 + responseMs),
    });
  });

  return {
    nickname,
    teamId,
    score,
    streak,
    bestStreak,
    totalResponseMs,
    answers,
    joinedAt: new Date(startedAt.getTime() + playerIndex * 750),
  };
};

const createDemoGame = async ({ fixture, quiz, hostId, gameIndex }) => {
  const existing = await Game.exists({ pin: fixture.pin });
  if (existing) return { created: false };

  const startedAt = new Date(Date.now() - fixture.daysAgo * 24 * 60 * 60 * 1000);
  const quizSnapshot = quiz.questions.map((question) => question.toObject());
  const teams = fixture.teamMode ? TEAM_PRESETS.map((team) => ({ ...team })) : [];

  const simulated = Array.from({ length: fixture.players }, (_, playerIndex) =>
    simulatePlayer({
      quiz,
      playerIndex,
      gameIndex,
      teamId: fixture.teamMode
        ? TEAM_PRESETS[playerIndex % TEAM_PRESETS.length].id
        : null,
      startedAt,
    }),
  );

  const stats = quiz.questions.map((questionDoc, qIndex) => {
    const question = questionDoc.toObject();
    const stat = computeQuestionStat({
      question: { ...question, qIndex },
      answers: simulated.flatMap((player) =>
        player.answers.filter((answer) => answer.qIndex === qIndex),
      ),
    });
    stat.qIndex = qIndex;
    return stat;
  });

  const endedAt = new Date(startedAt.getTime() + quiz.questions.length * 12_000 + 30_000);
  const game = await Game.create({
    quizId: quiz._id,
    hostId,
    pin: fixture.pin,
    status: 'ENDED',
    phase: 'PODIUM',
    quizTitle: quiz.title,
    quizSnapshot,
    teamMode: fixture.teamMode,
    teams,
    currentIndex: quiz.questions.length - 1,
    startedAt,
    endedAt,
    aborted: false,
    finalPlayerCount: simulated.length,
    stats,
  });

  await Player.insertMany(
    simulated.map((player) => ({
      gameId: game._id,
      nickname: player.nickname,
      nicknameLower: player.nickname.toLowerCase(),
      tokenHash: hashToken(generatePlayerToken()),
      deviceId: `seed-${fixture.pin}-${player.nickname.toLowerCase()}`,
      teamId: player.teamId,
      score: player.score,
      streak: player.streak,
      bestStreak: player.bestStreak,
      totalResponseMs: player.totalResponseMs,
      answers: player.answers,
      connected: false,
      kicked: false,
      joinedAt: player.joinedAt,
    })),
  );

  await Quiz.updateOne({ _id: quiz._id }, { $inc: { timesPlayed: 1 } });
  return { created: true, game };
};

export const seed = async ({ reset = false, quiet = false } = {}) => {
  const demoEmails = DEMO_USERS.map((user) => user.email);
  const demoHosts = await User.find({ email: { $in: demoEmails } }).select('_id email');

  if (reset) {
    const gamePins = GAME_FIXTURES.map((fixture) => fixture.pin);
    const demoGames = await Game.find({ pin: { $in: gamePins } }).select('_id');
    const gameIds = demoGames.map((game) => game._id);
    await Player.deleteMany({ gameId: { $in: gameIds } });
    await Game.deleteMany({ pin: { $in: gamePins } });
    await Quiz.deleteMany({ ownerId: { $in: demoHosts.map((host) => host._id) } });
    await AiJob.deleteMany({ hostId: { $in: demoHosts.map((host) => host._id) } });
    await User.deleteMany({ email: { $in: demoEmails } });
  }

  let usersCreated = 0;
  let usersSkipped = 0;
  for (const demo of DEMO_USERS) {
    const existing = await User.findOne({ email: demo.email });
    if (existing) {
      if (existing.role !== demo.role || !existing.isActive) {
        existing.role = demo.role;
        existing.isActive = true;
        await existing.save({ validateBeforeSave: false });
      }
      usersSkipped += 1;
      continue;
    }
    const passwordHash = await bcrypt.hash(demo.password, 10);
    await User.create({
      name: demo.name,
      email: demo.email,
      passwordHash,
      role: demo.role,
    });
    usersCreated += 1;
  }

  const users = await User.find({ email: { $in: demoEmails } });
  const userByEmail = new Map(users.map((user) => [user.email, user]));

  let quizzesCreated = 0;
  const quizzesByTitle = new Map();

  for (const definition of QUIZZES) {
    const owner = userByEmail.get(definition.owner);
    if (!owner) continue;

    let quiz = await Quiz.findOne({ ownerId: owner._id, title: definition.title });
    if (!quiz) {
      quiz = await Quiz.create({
        ownerId: owner._id,
        title: definition.title,
        description: definition.description,
        subject: definition.subject,
        visibility: definition.visibility,
        questions: definition.questions,
      });
      quizzesCreated += 1;
    }
    quizzesByTitle.set(definition.title, quiz);
  }

  let gamesCreated = 0;
  for (let index = 0; index < GAME_FIXTURES.length; index += 1) {
    const fixture = GAME_FIXTURES[index];
    const quiz = quizzesByTitle.get(fixture.quizTitle);
    if (!quiz) continue;
    const result = await createDemoGame({
      fixture,
      quiz,
      hostId: quiz.ownerId,
      gameIndex: index,
    });
    if (result.created) gamesCreated += 1;
  }

  if (!quiet) {
    console.log(
      `[seed] users: ${usersCreated} created, ${usersSkipped} present · quizzes: ${quizzesCreated} created · games: ${gamesCreated} created`,
    );
    console.log(
      '[seed] logins: admin@demo.com / Admin@123 · host1@demo.com / Host@123 · host2@demo.com / Host@123',
    );
  }

  return {
    usersCreated,
    usersSkipped,
    quizzesCreated,
    gamesCreated,
  };
};

const isDirectRun =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  const run = async () => {
    const { connectDB, disconnectDB } = await import('../src/config/db.js');
    const mode = await connectDB();
    console.log(`[seed] connected (${mode})`);
    await seed({ reset: process.argv.includes('--reset') });
    await disconnectDB();
    console.log('[seed] done');
  };

  run().catch((error) => {
    console.error('[seed] failed:', error);
    process.exitCode = 1;
  });
}
