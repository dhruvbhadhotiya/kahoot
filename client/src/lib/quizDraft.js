export const OPTION_IDS = ['a', 'b', 'c', 'd'];

export const optionIdFor = (index) => OPTION_IDS[index] || `o${index}`;

export const randomKey = () => {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `q-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
};

const DEFAULT_SLIDER = { min: 0, max: 100, step: 1, correctValue: 50, tolerance: 5, unit: '' };

const optionRows = (texts = [], correctIndexes = []) =>
  texts.slice(0, 4).map((text, index) => ({
    id: optionIdFor(index),
    text,
    isCorrect: correctIndexes.includes(index),
  }));

const baseQuestion = (type) => ({
  _key: randomKey(),
  type,
  text: '',
  imageUrl: '',
  options: [],
  acceptedAnswers: [],
  slider: undefined,
  timeLimitSec: 20,
  pointsMultiplier: 1,
  difficulty: 'MEDIUM',
  bloomTag: '',
  explanation: '',
});

export const defaultQuestion = (type = 'MCQ') => {
  const base = baseQuestion(type);

  switch (type) {
    case 'MULTI':
      return {
        ...base,
        text: 'Untitled multi-select question',
        options: optionRows(['Option A', 'Option B', 'Option C'], [0, 1]),
      };
    case 'TRUE_FALSE':
      return {
        ...base,
        text: 'Untitled true/false question',
        options: optionRows(['True', 'False'], [0]),
      };
    case 'TYPE_ANSWER':
      return {
        ...base,
        text: 'Untitled short-answer question',
        acceptedAnswers: ['answer'],
      };
    case 'POLL':
      return {
        ...base,
        text: 'Untitled poll question',
        options: optionRows(['Option A', 'Option B'], []),
        pointsMultiplier: 0,
      };
    case 'SLIDER':
      return {
        ...base,
        text: 'Untitled slider question',
        slider: { ...DEFAULT_SLIDER },
      };
    case 'MCQ':
    default:
      return {
        ...base,
        type: 'MCQ',
        text: 'Untitled multiple-choice question',
        options: optionRows(['Option A', 'Option B'], [0]),
      };
  }
};

export const normalizeOptions = (options = []) =>
  options.slice(0, 4).map((option, index) => ({
    id: optionIdFor(index),
    text: String(option.text ?? ''),
    isCorrect: Boolean(option.isCorrect),
  }));

const withOptionDefaults = (options, type) => {
  const normalized = normalizeOptions(options);
  if (!['MCQ', 'MULTI', 'TRUE_FALSE', 'POLL'].includes(type)) return [];
  if (normalized.length >= 2) return normalized;
  return optionRows(['Option A', 'Option B'], type === 'POLL' ? [] : [0]);
};

export const ensureQuestionShape = (question = {}) => {
  const type = question.type || 'MCQ';
  return {
    ...baseQuestion(type),
    ...question,
    _key: question._key || randomKey(),
    type,
    text: question.text ?? '',
    imageUrl: question.imageUrl || '',
    options: withOptionDefaults(question.options, type),
    acceptedAnswers: Array.isArray(question.acceptedAnswers) ? question.acceptedAnswers : [],
    slider:
      type === 'SLIDER'
        ? { ...DEFAULT_SLIDER, ...(question.slider || {}) }
        : question.slider,
    timeLimitSec: question.timeLimitSec ?? 20,
    pointsMultiplier: question.pointsMultiplier ?? 1,
    difficulty: question.difficulty || 'MEDIUM',
    bloomTag: question.bloomTag || '',
    explanation: question.explanation || '',
  };
};

export const withDraftKeys = (quiz) => ({
  ...quiz,
  questions: (quiz.questions || []).map(ensureQuestionShape),
});

export const changeQuestionType = (question, type) => {
  if (question.type === type) return question;

  const base = {
    ...question,
    type,
    bloomTag: question.bloomTag || '',
  };

  if (type === 'TRUE_FALSE') {
    return {
      ...base,
      options: optionRows(['True', 'False'], [0]),
      acceptedAnswers: [],
      slider: undefined,
      pointsMultiplier: question.pointsMultiplier || 1,
    };
  }

  if (['MCQ', 'MULTI', 'POLL'].includes(type)) {
    let texts = (question.options || []).map((option) => option.text).filter(Boolean);
    if (texts.length < 2) texts = ['Option A', 'Option B'];
    texts = texts.slice(0, 4);

    if (type === 'POLL') {
      return {
        ...base,
        options: optionRows(texts, []),
        acceptedAnswers: [],
        slider: undefined,
        pointsMultiplier: 0,
      };
    }

    let correctIndexes = [0];
    if (type === 'MULTI') {
      correctIndexes = texts.length >= 2 ? [0, 1] : [0];
    }

    return {
      ...base,
      options: optionRows(texts, correctIndexes),
      acceptedAnswers: [],
      slider: undefined,
      pointsMultiplier: question.pointsMultiplier || 1,
    };
  }

  if (type === 'TYPE_ANSWER') {
    return {
      ...base,
      options: [],
      acceptedAnswers:
        question.acceptedAnswers?.length > 0 ? question.acceptedAnswers : ['answer'],
      slider: undefined,
      pointsMultiplier: question.pointsMultiplier || 1,
    };
  }

  if (type === 'SLIDER') {
    return {
      ...base,
      options: [],
      acceptedAnswers: [],
      slider: { ...DEFAULT_SLIDER, ...(question.slider || {}) },
      pointsMultiplier: question.pointsMultiplier || 1,
    };
  }

  return base;
};

export const renumberOptions = (options) =>
  options.slice(0, 4).map((option, index) => ({ ...option, id: optionIdFor(index) }));

export const duplicateQuestion = (question) => ({
  ...question,
  _key: randomKey(),
  options: (question.options || []).map((option) => ({ ...option })),
  acceptedAnswers: [...(question.acceptedAnswers || [])],
  slider: question.slider ? { ...question.slider } : undefined,
});

export const toQuizPayload = (draft) => ({
  title: String(draft.title || '').trim(),
  description: String(draft.description || '').trim(),
  coverUrl: draft.coverUrl || '',
  visibility: draft.visibility || 'PRIVATE',
  subject: String(draft.subject || '').trim(),
  questions: draft.questions.map((question) => {
    const payload = {
      type: question.type,
      text: String(question.text || '').trim(),
      imageUrl: question.imageUrl || '',
      options: (question.options || []).map((option) => ({
        id: option.id,
        text: String(option.text || '').trim(),
        isCorrect: Boolean(option.isCorrect),
      })),
      acceptedAnswers: (question.acceptedAnswers || [])
        .map((answer) => String(answer || '').trim())
        .filter(Boolean),
      timeLimitSec: Number(question.timeLimitSec),
      pointsMultiplier: Number(question.pointsMultiplier),
      difficulty: question.difficulty || 'MEDIUM',
      bloomTag: question.bloomTag || '',
      explanation: String(question.explanation || '').trim(),
    };

    if (question.type === 'SLIDER' && question.slider) {
      payload.slider = {
        min: Number(question.slider.min),
        max: Number(question.slider.max),
        step: Number(question.slider.step),
        correctValue: Number(question.slider.correctValue),
        tolerance: Number(question.slider.tolerance),
        unit: String(question.slider.unit || '').trim(),
      };
    }

    return payload;
  }),
});
