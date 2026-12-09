import mongoose from 'mongoose';
import { DIFFICULTIES, QUESTION_TYPES } from '../config/constants.js';

const aiJobSchema = new mongoose.Schema(
  {
    hostId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    source: {
      type: String,
      enum: ['TOPIC', 'PDF'],
      default: 'TOPIC',
    },
    status: {
      type: String,
      enum: ['PENDING', 'DONE', 'FAILED'],
      default: 'PENDING',
    },
    topic: { type: String, trim: true, default: '' },
    count: { type: Number, default: 10 },
    types: { type: [{ type: String, enum: QUESTION_TYPES }], default: [] },
    difficulty: { type: String, enum: DIFFICULTIES, default: 'MEDIUM' },
    provider: { type: String, default: 'mock' },
    draftQuestions: { type: [mongoose.Schema.Types.Mixed], default: [] },
    error: { type: String, default: '' },
    tokensUsed: { type: Number, default: 0 },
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

aiJobSchema.index({ hostId: 1, createdAt: -1 });

export const AiJob = mongoose.model('AiJob', aiJobSchema);
