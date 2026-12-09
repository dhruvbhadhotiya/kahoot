const OPTION_TYPES = ['MCQ', 'MULTI', 'TRUE_FALSE', 'POLL'];

const hasText = (value) => String(value ?? '').trim().length > 0;

/**
 * Mirror of the server rules, for inline feedback before autosave/PATCH.
 * Returns { valid, errors: { title?, description?, questions?: { [index]: {...} } } }
 */
export function validateQuizDraft(draft) {
  const errors = {};
  if (!draft) {
    return { valid: false, errors: { general: 'Quiz not loaded yet.' } };
  }

  const title = String(draft.title ?? '').trim();
  if (title.length < 3) errors.title = 'Title must be at least 3 characters.';
  else if (title.length > 120) errors.title = 'Title must be 120 characters or fewer.';

  if (String(draft.description ?? '').trim().length > 500) {
    errors.description = 'Description must be 500 characters or fewer.';
  }
  if (String(draft.subject ?? '').trim().length > 50) {
    errors.subject = 'Subject must be 50 characters or fewer.';
  }

  if (!Array.isArray(draft.questions) || draft.questions.length === 0) {
    errors.questionsGeneral = 'Add at least one question.';
    return { valid: false, errors };
  }
  if (draft.questions.length > 100) {
    errors.questionsGeneral = 'A quiz can have at most 100 questions.';
  }

  const questionErrors = {};

  draft.questions.forEach((question, index) => {
    const issue = {};

    if (!hasText(question.text)) issue.text = 'Question text is required.';
    else if (String(question.text).trim().length > 200) {
      issue.text = 'Question text must be 200 characters or fewer.';
    }

    const limit = Number(question.timeLimitSec);
    if (!Number.isInteger(limit) || limit < 5 || limit > 120) {
      issue.timeLimitSec = 'Time limit must be 5–120 seconds.';
    }

    if (![0, 1, 2].includes(Number(question.pointsMultiplier))) {
      issue.pointsMultiplier = 'Points must be 0, 1× or 2×.';
    }

    if (OPTION_TYPES.includes(question.type)) {
      const options = question.options || [];
      if (options.length < 2 || options.length > 4) {
        issue.options = 'This question needs 2–4 options.';
      }
      if (question.type === 'TRUE_FALSE' && options.length !== 2) {
        issue.options = 'True/False needs exactly 2 options.';
      }
      if (options.some((option) => !hasText(option.text))) {
        issue.options = 'Every option needs text.';
      }
      const texts = options.map((option) => String(option.text || '').trim().toLowerCase());
      if (new Set(texts).size !== texts.length) {
        issue.options = 'Options must be unique.';
      }
      const correct = options.filter((option) => option.isCorrect).length;
      if ((question.type === 'MCQ' || question.type === 'TRUE_FALSE') && correct !== 1) {
        issue.options = 'Mark exactly one correct option.';
      }
      if (question.type === 'MULTI' && correct < 1) {
        issue.options = 'Mark at least one correct option.';
      }
      if (question.type === 'POLL' && correct > 0) {
        issue.options = 'Polls cannot have a correct option.';
      }
    }

    if (question.type === 'TYPE_ANSWER') {
      const answers = (question.acceptedAnswers || []).filter(hasText);
      if (answers.length < 1) issue.acceptedAnswers = 'Add at least one accepted answer.';
      if (answers.length > 5) issue.acceptedAnswers = 'Add at most 5 accepted answers.';
      if (answers.some((answer) => String(answer).trim().length > 60)) {
        issue.acceptedAnswers = 'Answers must be 60 characters or fewer.';
      }
    }

    if (question.type === 'SLIDER') {
      const slider = question.slider || {};
      const values = [
        slider.min,
        slider.max,
        slider.step,
        slider.correctValue,
        slider.tolerance,
      ].map(Number);
      if (!values.every(Number.isFinite)) {
        issue.slider = 'Fill in the whole slider range.';
      } else {
        const [min, max, step, correctValue, tolerance] = values;
        if (min >= max) issue.slider = 'Min must be lower than max.';
        else if (step <= 0) issue.slider = 'Step must be greater than 0.';
        else if (correctValue < min || correctValue > max) {
          issue.slider = 'Correct value must be inside the range.';
        } else if (tolerance <= 0) issue.slider = 'Tolerance must be greater than 0.';
      }
    }

    if (question.type === 'POLL' && Number(question.pointsMultiplier) !== 0) {
      issue.pointsMultiplier = 'Polls cannot award points.';
    }

    if (Object.keys(issue).length > 0) questionErrors[index] = issue;
  });

  if (Object.keys(questionErrors).length > 0) errors.questions = questionErrors;

  return { valid: Object.keys(errors).length === 0, errors };
}

export const questionErrorCount = (errors = {}) =>
  Object.keys(errors.questions || {}).length + (errors.questionsGeneral ? 1 : 0);
