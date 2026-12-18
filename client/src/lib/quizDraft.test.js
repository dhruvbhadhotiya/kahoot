import { describe, expect, it } from 'vitest';
import {
  OPTION_IDS,
  changeQuestionType,
  defaultQuestion,
  duplicateQuestion,
  ensureQuestionShape,
  normalizeOptions,
  optionIdFor,
  randomKey,
  renumberOptions,
  toQuizPayload,
  withDraftKeys,
} from './quizDraft.js';

describe('quizDraft helpers', () => {
  it('exposes stable option ids', () => {
    expect(OPTION_IDS).toEqual(['a', 'b', 'c', 'd']);
    expect(optionIdFor(0)).toBe('a');
    expect(optionIdFor(3)).toBe('d');
    expect(optionIdFor(4)).toBe('o4');
    expect(optionIdFor(9)).toBe('o9');
  });

  it('generates unique draft keys', () => {
    const a = randomKey();
    const b = randomKey();
    expect(typeof a).toBe('string');
    expect(a.length).toBeGreaterThan(0);
    expect(a).not.toBe(b);
  });

  it('builds default questions for every supported type', () => {
    const mcq = defaultQuestion();
    expect(mcq).toMatchObject({
      type: 'MCQ',
      text: 'Untitled multiple-choice question',
      timeLimitSec: 20,
      pointsMultiplier: 1,
      difficulty: 'MEDIUM',
    });
    expect(mcq.options.map((option) => option.id)).toEqual(['a', 'b']);
    expect(mcq.options.filter((option) => option.isCorrect)).toHaveLength(1);

    const multi = defaultQuestion('MULTI');
    expect(multi.type).toBe('MULTI');
    expect(multi.options).toHaveLength(3);
    expect(multi.options.filter((option) => option.isCorrect)).toHaveLength(2);

    const tf = defaultQuestion('TRUE_FALSE');
    expect(tf.options.map((option) => option.text)).toEqual(['True', 'False']);
    expect(tf.options[0].isCorrect).toBe(true);

    const typed = defaultQuestion('TYPE_ANSWER');
    expect(typed.options).toEqual([]);
    expect(typed.acceptedAnswers).toEqual(['answer']);

    const poll = defaultQuestion('POLL');
    expect(poll.pointsMultiplier).toBe(0);
    expect(poll.options.every((option) => !option.isCorrect)).toBe(true);

    const slider = defaultQuestion('SLIDER');
    expect(slider.options).toEqual([]);
    expect(slider.slider).toEqual({
      min: 0,
      max: 100,
      step: 1,
      correctValue: 50,
      tolerance: 5,
      unit: '',
    });

    expect(defaultQuestion('UNKNOWN').type).toBe('MCQ');
  });

  it('normalizes options: caps at four, reassigns ids and coerces values', () => {
    const result = normalizeOptions([
      { id: 'z', text: 1, isCorrect: 1 },
      { text: null },
      { text: 'C', isCorrect: false },
      { text: 'D', isCorrect: true },
      { text: 'E', isCorrect: true },
    ]);
    expect(result).toEqual([
      { id: 'a', text: '1', isCorrect: true },
      { id: 'b', text: '', isCorrect: false },
      { id: 'c', text: 'C', isCorrect: false },
      { id: 'd', text: 'D', isCorrect: true },
    ]);
  });

  it('fills option defaults when a question has too few options', () => {
    const mcq = ensureQuestionShape({ type: 'MCQ', text: 'Q', options: [] });
    expect(mcq.options).toHaveLength(2);
    expect(mcq.options[0].id).toBe('a');
    expect(mcq._key).toBeTruthy();

    const poll = ensureQuestionShape({ type: 'POLL', options: [{ text: 'Only' }] });
    expect(poll.options.map((option) => option.text)).toEqual(['Option A', 'Option B']);
    expect(poll.options.every((option) => !option.isCorrect)).toBe(true);

    const typed = ensureQuestionShape({ type: 'TYPE_ANSWER', options: [{ text: 'A' }] });
    expect(typed.options).toEqual([]);
    expect(typed.acceptedAnswers).toEqual([]);
  });

  it('keeps provided question fields and slider defaults', () => {
    const question = ensureQuestionShape({
      type: 'SLIDER',
      text: 'Pick a number',
      pointsMultiplier: 2,
      slider: { min: 10, max: 20 },
      acceptedAnswers: ['ignored'],
    });
    expect(question.text).toBe('Pick a number');
    expect(question.pointsMultiplier).toBe(2);
    expect(question.acceptedAnswers).toEqual(['ignored']);
    expect(question.slider).toMatchObject({ min: 10, max: 20, step: 1, correctValue: 50 });
  });

  it('attaches keys to every quiz question', () => {
    const quiz = withDraftKeys({ title: 'Q', questions: [{ type: 'MCQ' }, { type: 'POLL' }] });
    expect(quiz.title).toBe('Q');
    expect(quiz.questions).toHaveLength(2);
    expect(quiz.questions.every((question) => typeof question._key === 'string')).toBe(true);
    expect(withDraftKeys({}).questions).toEqual([]);
  });

  it('changeQuestionType returns the same object when the type is unchanged', () => {
    const question = defaultQuestion('MCQ');
    expect(changeQuestionType(question, 'MCQ')).toBe(question);
  });

  it('changeQuestionType converts to true/false', () => {
    const question = defaultQuestion('MCQ');
    const converted = changeQuestionType(question, 'TRUE_FALSE');
    expect(converted.type).toBe('TRUE_FALSE');
    expect(converted.options.map((option) => option.text)).toEqual(['True', 'False']);
    expect(converted.acceptedAnswers).toEqual([]);
    expect(converted.slider).toBeUndefined();
    expect(converted.pointsMultiplier).toBe(1);
  });

  it('changeQuestionType converts option types and keeps labels', () => {
    const question = defaultQuestion('MCQ');
    question.options = [
      { id: 'a', text: 'One', isCorrect: true },
      { id: 'b', text: 'Two', isCorrect: false },
      { id: 'c', text: 'Three', isCorrect: false },
    ];

    const multi = changeQuestionType(question, 'MULTI');
    expect(multi.options.map((option) => option.text)).toEqual(['One', 'Two', 'Three']);
    expect(multi.options.map((option) => option.isCorrect)).toEqual([true, true, false]);

    const poll = changeQuestionType(question, 'POLL');
    expect(poll.pointsMultiplier).toBe(0);
    expect(poll.options.every((option) => !option.isCorrect)).toBe(true);
    expect(poll.options.map((option) => option.text)).toEqual(['One', 'Two', 'Three']);

    const fallbackLabels = changeQuestionType(
      { ...question, type: 'MULTI', options: [{ id: 'a', text: '', isCorrect: true }] },
      'MCQ',
    );
    expect(fallbackLabels.options.map((option) => option.text)).toEqual(['Option A', 'Option B']);
  });

  it('changeQuestionType converts to short answer and slider', () => {
    const question = defaultQuestion('MCQ');
    const typed = changeQuestionType({ ...question, acceptedAnswers: ['42'] }, 'TYPE_ANSWER');
    expect(typed.options).toEqual([]);
    expect(typed.acceptedAnswers).toEqual(['42']);
    expect(typed.slider).toBeUndefined();

    const typedDefault = changeQuestionType(defaultQuestion('MCQ'), 'TYPE_ANSWER');
    expect(typedDefault.acceptedAnswers).toEqual(['answer']);

    const slider = changeQuestionType({ ...question, slider: { min: 5 } }, 'SLIDER');
    expect(slider.options).toEqual([]);
    expect(slider.acceptedAnswers).toEqual([]);
    expect(slider.slider).toMatchObject({ min: 5, max: 100, step: 1 });
  });

  it('renumbers options and caps them at four', () => {
    const result = renumberOptions([
      { id: 'x', text: 'A', isCorrect: true },
      { id: 'y', text: 'B', isCorrect: false },
      { id: 'z', text: 'C', isCorrect: false },
      { id: 'w', text: 'D', isCorrect: false },
      { id: 'v', text: 'E', isCorrect: false },
    ]);
    expect(result.map((option) => option.id)).toEqual(['a', 'b', 'c', 'd']);
    expect(result[0]).toMatchObject({ text: 'A', isCorrect: true });
    expect(result).toHaveLength(4);
  });

  it('duplicates a question with a new key and deep-copied arrays', () => {
    const original = defaultQuestion('SLIDER');
    original.options = [{ id: 'a', text: 'A', isCorrect: true }];
    original.acceptedAnswers = ['x'];
    const copy = duplicateQuestion(original);
    expect(copy._key).not.toBe(original._key);
    expect(copy).toEqual({ ...original, _key: copy._key });
    expect(copy.options).not.toBe(original.options);
    expect(copy.options[0]).not.toBe(original.options[0]);
    expect(copy.acceptedAnswers).not.toBe(original.acceptedAnswers);
    expect(copy.slider).not.toBe(original.slider);
  });

  it('serializes a draft into the server payload', () => {
    const slider = defaultQuestion('SLIDER');
    slider.text = '  Rate this  ';
    slider.options = [{ id: 'a', text: ' A ', isCorrect: 1 }];
    slider.acceptedAnswers = [' one ', '', 'two'];
    slider.timeLimitSec = '30';
    slider.pointsMultiplier = '2';
    slider.explanation = '  because  ';
    slider.slider = { min: '0', max: '10', step: '1', correctValue: '5', tolerance: '1', unit: ' pts ' };

    const mcq = defaultQuestion('MCQ');
    mcq.text = ' Q ';
    mcq.options = [
      { id: 'a', text: ' Yes ', isCorrect: 1 },
      { id: 'b', text: ' No ', isCorrect: 0 },
    ];
    mcq.acceptedAnswers = ['  ', 'x ', ''];

    const payload = toQuizPayload({
      title: '  My Quiz  ',
      description: '  Desc  ',
      subject: '  Math  ',
      visibility: 'PUBLIC',
      coverUrl: 'https://img.example/cover.png',
      questions: [slider, mcq],
    });

    expect(payload).toMatchObject({
      title: 'My Quiz',
      description: 'Desc',
      subject: 'Math',
      visibility: 'PUBLIC',
      coverUrl: 'https://img.example/cover.png',
    });
    expect(payload.questions[0]).toEqual({
      type: 'SLIDER',
      text: 'Rate this',
      imageUrl: '',
      options: [{ id: 'a', text: 'A', isCorrect: true }],
      acceptedAnswers: ['one', 'two'],
      timeLimitSec: 30,
      pointsMultiplier: 2,
      difficulty: 'MEDIUM',
      bloomTag: '',
      explanation: 'because',
      slider: { min: 0, max: 10, step: 1, correctValue: 5, tolerance: 1, unit: 'pts' },
    });
    expect(payload.questions[1]).not.toHaveProperty('slider');
    expect(payload.questions[1].options).toEqual([
      { id: 'a', text: 'Yes', isCorrect: true },
      { id: 'b', text: 'No', isCorrect: false },
    ]);
    expect(payload.questions[1].acceptedAnswers).toEqual(['x']);
    expect(payload.questions[1].timeLimitSec).toBe(20);
  });

  it('applies payload defaults for missing fields', () => {
    const payload = toQuizPayload({ questions: [{ type: 'TYPE_ANSWER' }] });
    expect(payload).toMatchObject({
      title: '',
      description: '',
      coverUrl: '',
      visibility: 'PRIVATE',
      subject: '',
    });
    expect(payload.questions[0]).toMatchObject({
      type: 'TYPE_ANSWER',
      text: '',
      options: [],
      acceptedAnswers: [],
      difficulty: 'MEDIUM',
      bloomTag: '',
      explanation: '',
    });
    expect(Number.isNaN(payload.questions[0].timeLimitSec)).toBe(true);
  });
});
