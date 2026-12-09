import mongoose from 'mongoose';

const answerSchema = new mongoose.Schema(
  {
    qIndex: { type: Number, required: true },
    optionIds: { type: [String], default: [] },
    text: { type: String, default: '' },
    sliderValue: { type: Number, default: null },
    correct: { type: Boolean, default: null },
    points: { type: Number, default: 0 },
    streakBonus: { type: Number, default: 0 },
    responseMs: { type: Number, default: 0 },
    answeredAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const playerSchema = new mongoose.Schema(
  {
    gameId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Game',
      required: true,
      index: true,
    },
    nickname: { type: String, required: true, trim: true },
    nicknameLower: { type: String, required: true, trim: true },
    tokenHash: { type: String, required: true, select: false },
    deviceId: { type: String, default: '', trim: true },
    ipHash: { type: String, default: '', trim: true },
    teamId: { type: String, default: null },
    score: { type: Number, default: 0, min: 0 },
    streak: { type: Number, default: 0, min: 0 },
    bestStreak: { type: Number, default: 0, min: 0 },
    totalResponseMs: { type: Number, default: 0, min: 0 },
    answers: { type: [answerSchema], default: [] },
    connected: { type: Boolean, default: false },
    kicked: { type: Boolean, default: false },
    joinedAt: { type: Date, default: Date.now },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret) => {
        ret.id = String(ret._id);
        delete ret._id;
        delete ret.__v;
        delete ret.tokenHash;
        return ret;
      },
    },
  },
);

playerSchema.index({ gameId: 1, score: -1 });
playerSchema.index({ gameId: 1, nicknameLower: 1 }, { unique: true });
playerSchema.index({ tokenHash: 1 });
playerSchema.index({ gameId: 1, deviceId: 1 });

export const Player = mongoose.model('Player', playerSchema);
