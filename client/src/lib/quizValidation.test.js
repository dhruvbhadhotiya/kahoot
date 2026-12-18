import { describe, expect, it } from 'vitest';
import { questionErrorCount, validateQuizDraft } from './quizValidation.js';

const mcq = (overrides = {}) => ({
  type: 'MCQ',
  text: 'What is 2 + 2?',
  options: [
    { id: 'a', text: '4', isCorrect: true },
    { id: 'b', text: '5', isCorrect: false },
  ],
  acceptedAnswers: [],
  timeLimitSec: 20,
  pointsMultiplier: 1,
  ...overrides,
});

const draft = (overrides = {}) => ({
  title: 'Sample Quiz',
  description: 'A short description',
  subject: 'Math',
  questions: [mcq()],
  ...overrides,
});

describe('validateQuizDraft', () => {
  it('accepts a valid draft with no errors', () => {
    const result = validateQuizDraft(draft());
    expect(result).toEqual({ valid: true, errors: {} });
  });

  it('rejects a missing draft', () => {
    const result = validateQuizDraft(null);
    expect(result.valid).toBe(false);
    expect(result.errors.general).toMatch(/not loaded/i);
  });

  it('validates quiz title boundaries', () => {
    expect(validateQuizDraft(draft({ title: 'ab' })).errors.title).toMatch(/at least 3/);
    expect(validateQuizDraft(draft({ title: '   ' })).errors.title).toMatch(/at least 3/);
    expect(validateQuizDraft(draft({ title: 'x'.repeat(121) })).errors.title).toMatch(/120/);
    expect(validateQuizDraft(draft({ title: 'x'.repeat(120) })).valid).toBe(true);
  });

  it('validates description and subject length', () => {
    const errors = validateQuizDraft(
      draft({ description: 'd'.repeat(501), subject: 's'.repeat(51) }),
    ).errors;
    expect(errors.description).toBeTruthy();
    expect(errors.subject).toBeTruthy();
  });

  it('requires at least one question and caps at 100', () => {
    expect(validateQuizDraft(draft({ questions: [] })).errors.questionsGeneral).toMatch(
      /at least one/i,
    );
    const tooMany = Array.from({ length: 101 }, () => mcq());
    expect(validateQuizDraft(draft({ questions: tooMany })).errors.questionsGeneral).toMatch(
      /at most 100/i,
    );
  });

  it('validates common question fields', () => {
    const { valid, errors } = validateQuizDraft(
      draft({
        questions: [
          mcq({
            text: '   ',
            timeLimitSec: 2,
            pointsMultiplier: 5,
          }),
        ],
      }),
    );
    expect(valid).toBe(false);
    expect(errors.questions[0].text).toMatch(/required/i);
    expect(errors.questions[0].timeLimitSec).toBeTruthy();
    expect(errors.questions[0].pointsMultiplier).toBeTruthy();
  });

  it('rejects a question text longer than 200 characters', () => {
    const { errors } = validateQuizDraft(draft({ questions: [mcq({ text: 'x'.repeat(201) })] }));
    expect(errors.questions[0].text).toMatch(/200/);
  });

  it('enforces MCQ option count, uniqueness and a single correct answer', () => {
    const tooFew = mcq({ options: [{ id: 'a', text: 'Only', isCorrect: true }] });
    const tooMany = mcq({
      options: ['a', 'b', 'c', 'd', 'e'].map((id, index) => ({
        id,
        text: id,
        isCorrect: index === 0,
      })),
    });
    const empty = mcq({
      options: [
        { id: 'a', text: '', isCorrect: true },
        { id: 'b', text: 'B', isCorrect: false },
      ],
    });
    const duplicate = mcq({
      options: [
        { id: 'a', text: 'Same', isCorrect: true },
        { id: 'b', text: ' same ', isCorrect: false },
      ],
    });
    const noneCorrect = mcq({
      options: [
        { id: 'a', text: 'A', isCorrect: false },
        { id: 'b', text: 'B', isCorrect: false },
      ],
    });
    const twoCorrect = mcq({
      options: [
        { id: 'a', text: 'A', isCorrect: true },
        { id: 'b', text: 'B', isCorrect: true },
      ],
    });

    for (const question of [tooFew, tooMany]) {
      expect(validateQuizDraft(draft({ questions: [question] })).errors.questions[0].options).toMatch(
        /2.*4/,
      );
    }
    expect(validateQuizDraft(draft({ questions: [empty] })).errors.questions[0].options).toMatch(
      /needs text/i,
    );
    expect(
      validateQuizDraft(draft({ questions: [duplicate] })).errors.questions[0].options,
    ).toMatch(/unique/i);
    expect(
      validateQuizDraft(draft({ questions: [noneCorrect] })).errors.questions[0].options,
    ).toMatch(/exactly one/i);
    expect(
      validateQuizDraft(draft({ questions: [twoCorrect] })).errors.questions[0].options,
    ).toMatch(/exactly one/i);
  });

  it('handles true/false questions', () => {
    const valid = mcq({
      type: 'TRUE_FALSE',
      options: [
        { id: 'a', text: 'True', isCorrect: true },
        { id: 'b', text: 'False', isCorrect: false },
      ],
    });
    expect(validateQuizDraft(draft({ questions: [valid] })).valid).toBe(true);

    const threeOptions = mcq({
      type: 'TRUE_FALSE',
      options: [
        { id: 'a', text: 'True', isCorrect: true },
        { id: 'b', text: 'False', isCorrect: false },
        { id: 'c', text: 'Maybe', isCorrect: false },
      ],
    });
    expect(
      validateQuizDraft(draft({ questions: [threeOptions] })).errors.questions[0].options,
    ).toMatch(/exactly 2/i);
  });

  it('requires at least one correct option for multi-select', () => {
    const question = mcq({
      type: 'MULTI',
      options: [
        { id: 'a', text: 'A', isCorrect: false },
        { id: 'b', text: 'B', isCorrect: false },
      ],
    });
    expect(validateQuizDraft(draft({ questions: [question] })).errors.questions[0].options).toMatch(
      /at least one/i,
    );
    question.options[0].isCorrect = true;
    expect(validateQuizDraft(draft({ questions: [question] })).valid).toBe(true);
  });

  it('polls cannot have correct options or award points', () => {
    const question = mcq({
      type: 'POLL',
      pointsMultiplier: 1,
      options: [
        { id: 'a', text: 'A', isCorrect: true },
        { id: 'b', text: 'B', isCorrect: false },
      ],
    });
    const issue = validateQuizDraft(draft({ questions: [question] })).errors.questions[0];
    expect(issue.options).toMatch(/cannot have a correct option/i);
    expect(issue.pointsMultiplier).toMatch(/cannot award points/i);

    const validPoll = {
      ...question,
      pointsMultiplier: 0,
      options: [
        { id: 'a', text: 'A', isCorrect: false },
        { id: 'b', text: 'B', isCorrect: false },
      ],
    };
    expect(validateQuizDraft(draft({ questions: [validPoll] })).valid).toBe(true);
  });

  it('validates short-answer accepted answers', () => {
    const base = mcq({ type: 'TYPE_ANSWER', options: [], acceptedAnswers: ['answer'] });
    expect(validateQuizDraft(draft({ questions: [base] })).valid).toBe(true);

    const empty = { ...base, acceptedAnswers: ['   '] };
    expect(
      validateQuizDraft(draft({ questions: [empty] })).errors.questions[0].acceptedAnswers,
    ).toMatch(/at least one/i);

    const tooMany = { ...base, acceptedAnswers: ['a', 'b', 'c', 'd', 'e', 'f'] };
    expect(
      validateQuizDraft(draft({ questions: [tooMany] })).errors.questions[0].acceptedAnswers,
    ).toMatch(/at most 5/i);

    const tooLong = { ...base, acceptedAnswers: ['x'.repeat(61)] };
    expect(
      validateQuizDraft(draft({ questions: [tooLong] })).errors.questions[0].acceptedAnswers,
    ).toMatch(/60/);
  });

  it('validates slider question ranges', () => {
    const slider = (overrides = {}) =>
      mcq({
        type: 'SLIDER',
        options: [],
        slider: {
          min: 0,
          max: 100,
          step: 1,
          correctValue: 50,
          tolerance: 5,
          ...overrides,
        },
      });

    expect(validateQuizDraft(draft({ questions: [slider()] })).valid).toBe(true);
    expect(
      validateQuizDraft(draft({ questions: [slider({ min: 'abc' })] })).errors.questions[0].slider,
    ).toMatch(/whole slider range/i);
    expect(
      validateQuizDraft(draft({ questions: [slider({ min: 100, max: 100 })] })).errors.questions[0]
        .slider,
    ).toMatch(/Min must be lower/i);
    expect(
      validateQuizDraft(draft({ questions: [slider({ step: 0 })] })).errors.questions[0].slider,
    ).toMatch(/Step must be/i);
    expect(
      validateQuizDraft(draft({ questions: [slider({ correctValue: 150 })] })).errors.questions[0]
        .slider,
    ).toMatch(/inside the range/i);
    expect(
      validateQuizDraft(draft({ questions: [slider({ tolerance: 0 })] })).errors.questions[0]
        .slider,
    ).toMatch(/Tolerance must be/i);
  });

  it('counts invalid questions plus a general question error', () => {
    expect(questionErrorCount({})).toBe(0);
    expect(questionErrorCount({ questions: { 0: {}, 2: {} }, questionsGeneral: 'x' })).toBe(3);
    expect(questionErrorCount(undefined)).toBe(0);
  });
});
