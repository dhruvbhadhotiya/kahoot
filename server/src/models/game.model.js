import mongoose from 'mongoose';
import { GAME_PHASES, GAME_STATUS, TEAM_PRESETS } from '../config/constants.js';
import { questionSchema } from './quiz.model.js';

const teamSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
    color: { type: String, required: true },
  },
  { _id: false },
);

const distributionSchema = new mongoose.Schema(
  {
    key: { type: String, required: true },
    count: { type: Number, default: 0 },
    isCorrect: { type: Boolean, default: false },
  },
  { _id: false },
);

const questionStatSchema = new mongoose.Schema(
  {
    qIndex: { type: Number, required: true },
    answeredCount: { type: Number, default: 0 },
    correctCount: { type: Number, default: 0 },
    accuracy: { type: Number, default: null },
    avgResponseMs: { type: Number, default: 0 },
    distribution: { type: [distributionSchema], default: [] },
  },
  { _id: false },
);

const gameSchema = new mongoose.Schema(
  {
    quizId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Quiz',
      required: true,
      index: true,
    },
    hostId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    pin: {
      type: String,
      required: true,
    },
    // Only set while the game is joinable/live. Unique sparse index lets old
    // games keep their historical PIN while new games can reuse it.
    activePin: {
      type: String,
      default: undefined,
    },
    status: {
      type: String,
      enum: Object.values(GAME_STATUS),
      default: GAME_STATUS.LOBBY,
    },
    phase: {
      type: String,
      enum: GAME_PHASES,
      default: 'LOBBY',
    },
    paused: { type: Boolean, default: false },
    locked: { type: Boolean, default: false },
    showQuestionToPlayers: { type: Boolean, default: false },
    teamMode: { type: Boolean, default: false },
    quizTitle: { type: String, required: true, trim: true },
    quizSnapshot: {
      type: [questionSchema],
      required: true,
      validate: {
        validator: (questions) => Array.isArray(questions) && questions.length > 0,
        message: 'A game needs a quiz snapshot.',
      },
    },
    teams: {
      type: [teamSchema],
      default: () => TEAM_PRESETS.map((team) => ({ ...team })),
    },
    currentIndex: { type: Number, default: 0, min: 0 },
    startedAt: { type: Date, default: null },
    endedAt: { type: Date, default: null },
    aborted: { type: Boolean, default: false },
    stats: { type: [questionStatSchema], default: [] },
    finalPlayerCount: { type: Number, default: 0 },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret) => {
        ret.id = String(ret._id);
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  },
);

gameSchema.index({ activePin: 1 }, { unique: true, sparse: true });
gameSchema.index({ hostId: 1, createdAt: -1 });
gameSchema.index({ pin: 1, status: 1 });

export const Game = mongoose.model('Game', gameSchema);
