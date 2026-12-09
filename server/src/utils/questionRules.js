import { QUESTION_TYPES, TIME_LIMIT_MAX, TIME_LIMIT_MIN } from '../config/constants.js';

const OPTION_TYPES = ['MCQ', 'MULTI', 'TRUE_FALSE', 'POLL'];

/**
 * Validate a plain question object or a Mongoose subdocument.
 * Throws an Error whose message lists every problem found.
 * Used by both the Mongoose model (second line of defence) and services.
 */
export const assertQuestionValid = (question = {}) => {
  const problems = [];
  const type = question.type;
  const text = String(question.text ?? '').trim();
  const options = Array.isArray(question.options) ? question.options : [];
  const accepted = Array.isArray(question.acceptedAnswers) ? question.acceptedAnswers : [];

  if (!QUESTION_TYPES.includes(type)) {
    problems.push(`Unknown question type "${type}".`);
  }
  if (!text) problems.push('Question text is required.');
  if (text.length > 200) problems.push('Question text must be 200 characters or fewer.');

  const timeLimit = Number(question.timeLimitSec);
  if (!Number.isInteger(timeLimit) || timeLimit < TIME_LIMIT_MIN || timeLimit > TIME_LIMIT_MAX) {
    problems.push(`Time limit must be an integer between ${TIME_LIMIT_MIN} and ${TIME_LIMIT_MAX} seconds.`);
  }

  const multiplier = Number(question.pointsMultiplier);
  if (![0, 1, 2].includes(multiplier)) {
    problems.push('Points multiplier must be 0, 1 or 2.');
  }

  if (OPTION_TYPES.includes(type)) {
    if (options.length < 2 || options.length > 4) {
      problems.push('This question type needs 2–4 options.');
    }
    if (type === 'TRUE_FALSE' && options.length !== 2) {
      problems.push('True/False questions need exactly 2 options.');
    }
    if (options.some((option) => !String(option.text ?? '').trim())) {
      problems.push('Every option needs text.');
    }
    if (options.some((option) => String(option.text ?? '').trim().length > 120)) {
      problems.push('Option text must be 120 characters or fewer.');
    }
    if (options.some((option) => !String(option.id ?? '').trim())) {
      problems.push('Every option needs an id.');
    }

    const optionIds = options.map((option) => String(option.id ?? '').trim());
    if (new Set(optionIds).size !== optionIds.length) {
      problems.push('Option ids must be unique.');
    }

    const optionTexts = options.map((option) => String(option.text ?? '').trim().toLowerCase());
    if (new Set(optionTexts).size !== optionTexts.length) {
      problems.push('Options must be unique.');
    }

    const correctCount = options.filter((option) => Boolean(option.isCorrect)).length;
    if ((type === 'MCQ' || type === 'TRUE_FALSE') && correctCount !== 1) {
      problems.push('Exactly one option must be correct.');
    }
    if (type === 'MULTI' && correctCount < 1) {
      problems.push('Select at least one correct option.');
    }
    if (type === 'POLL' && correctCount > 0) {
      problems.push('Poll questions cannot have a correct option.');
    }
  }

  if (type === 'TYPE_ANSWER') {
    if (accepted.length < 1) problems.push('Add at least one accepted answer.');
    if (accepted.length > 5) problems.push('Add at most 5 accepted answers.');
    if (accepted.some((answer) => !String(answer ?? '').trim())) {
      problems.push('Accepted answers cannot be empty.');
    }
    if (accepted.some((answer) => String(answer ?? '').trim().length > 60)) {
      problems.push('Accepted answers must be 60 characters or fewer.');
    }
  }

  if (type === 'SLIDER') {
    const slider = question.slider || {};
    const min = Number(slider.min);
    const max = Number(slider.max);
    const step = Number(slider.step);
    const correctValue = Number(slider.correctValue);
    const tolerance = Number(slider.tolerance);

    if (![min, max, step, correctValue, tolerance].every(Number.isFinite)) {
      problems.push('Slider needs a min, max, step, correct value and tolerance.');
    } else {
      if (min >= max) problems.push('Slider min must be lower than max.');
      if (step <= 0) problems.push('Slider step must be greater than 0.');
      if (correctValue < min || correctValue > max) {
        problems.push('Slider correct value must be inside the range.');
      }
      if (tolerance <= 0) problems.push('Slider tolerance must be greater than 0.');
    }
  }

  if (type === 'POLL' && multiplier !== 0) {
    problems.push('Poll questions cannot award points.');
  }

  if (problems.length) {
    throw new Error(problems.join(' '));
  }
};
