import mongoose from 'mongoose';
import {
  BLOOM_TAGS,
  DIFFICULTIES,
  QUESTION_MAX,
  QUESTION_MIN,
  QUESTION_TYPES,
  TIME_LIMIT_MAX,
  TIME_LIMIT_MIN,
  VISIBILITY,
} from '../config/constants.js';
import { assertQuestionValid } from '../utils/questionRules.js';

const optionSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, trim: true },
    text: { type: String, required: true, trim: true },
    isCorrect: { type: Boolean, default: false },
  },
  { _id: false },
);

const sliderSchema = new mongoose.Schema(
  {
    min: { type: Number, required: true },
    max: { type: Number, required: true },
    step: { type: Number, required: true, default: 1 },
    correctValue: { type: Number, required: true },
    tolerance: { type: Number, required: true, default: 0 },
    unit: { type: String, trim: true, default: '' },
  },
  { _id: false },
);

export const questionSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: QUESTION_TYPES,
      required: true,
    },
    text: { type: String, required: true, trim: true },
    imageUrl: { type: String, trim: true, default: '' },
    options: { type: [optionSchema], default: [] },
    acceptedAnswers: { type: [String], default: [] },
    slider: { type: sliderSchema, default: undefined },
    timeLimitSec: {
      type: Number,
      required: true,
      min: TIME_LIMIT_MIN,
      max: TIME_LIMIT_MAX,
      default: 20,
    },
    pointsMultiplier: {
      type: Number,
      enum: [0, 1, 2],
      default: 1,
    },
    order: { type: Number, default: 0 },
    difficulty: {
      type: String,
      enum: DIFFICULTIES,
      default: 'MEDIUM',
    },
    bloomTag: {
      type: String,
      enum: [...BLOOM_TAGS, ''],
      default: '',
    },
    explanation: { type: String, trim: true, default: '' },
  },
  { _id: true },
);

// Second line of defence: never persist an invalid question, even if a controller
// forgets to run the Zod validator.
questionSchema.pre('validate', function validateQuestion(next) {
  try {
    assertQuestionValid(this);
    next();
  } catch (error) {
    next(error);
  }
});

const quizSchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Title is required.'],
      trim: true,
      minlength: [3, 'Title must be at least 3 characters.'],
      maxlength: [120, 'Title must be 120 characters or fewer.'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, 'Description must be 500 characters or fewer.'],
      default: '',
    },
    coverUrl: { type: String, trim: true, default: '' },
    visibility: {
      type: String,
      enum: Object.values(VISIBILITY),
      default: VISIBILITY.PRIVATE,
    },
    subject: {
      type: String,
      trim: true,
      maxlength: [50, 'Subject must be 50 characters or fewer.'],
      default: '',
    },
    timesPlayed: { type: Number, default: 0, min: 0 },
    aiJobId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AiJob',
      default: null,
    },
    questions: {
      type: [questionSchema],
      validate: {
        validator: (questions) =>
          Array.isArray(questions) &&
          questions.length >= QUESTION_MIN &&
          questions.length <= QUESTION_MAX,
        message: `A quiz needs between ${QUESTION_MIN} and ${QUESTION_MAX} questions.`,
      },
    },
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

quizSchema.pre('validate', function assignOrder(next) {
  if (Array.isArray(this.questions)) {
    this.questions.forEach((question, index) => {
      question.order = index;
    });
  }
  next();
});

quizSchema.index({ ownerId: 1, createdAt: -1 });
quizSchema.index({ visibility: 1, subject: 1 });
quizSchema.index({ title: 'text', description: 'text' });

export const Quiz = mongoose.model('Quiz', quizSchema);
