import { createRequire } from 'node:module';
import { z } from 'zod';
import { env } from '../config/env.js';
import { BLOOM_TAGS, DIFFICULTIES, QUESTION_TYPES } from '../config/constants.js';
import { AiJob } from '../models/aijob.model.js';
import { AppError } from '../utils/AppError.js';
import { logger } from '../utils/logger.js';
import { questionSchema } from '../validators/quiz.validator.js';

const require = createRequire(import.meta.url);
const pdfParse = require('pdf-parse/lib/pdf-parse.js');

const OPTION_IDS = ['a', 'b', 'c', 'd'];
const AI_TEXT_LIMIT = 12_000;

const draftsSchema = z.array(questionSchema).min(1).max(20);

const TYPE_ALIASES = {
  MCQ: 'MCQ',
  MULTIPLE_CHOICE: 'MCQ',
  SINGLE: 'MCQ',
  MULTI: 'MULTI',
  MULTIPLE_SELECT: 'MULTI',
  MULTISELECT: 'MULTI',
  TRUE_FALSE: 'TRUE_FALSE',
  TRUEFALSE: 'TRUE_FALSE',
  BOOLEAN: 'TRUE_FALSE',
  TYPE_ANSWER: 'TYPE_ANSWER',
  SHORT_ANSWER: 'TYPE_ANSWER',
  TEXT: 'TYPE_ANSWER',
  POLL: 'POLL',
  SLIDER: 'SLIDER',
};

const asString = (value, max = 500) => String(value ?? '').trim().slice(0, max);

const asArray = (value) => {
  if (Array.isArray(value)) return value;
  if (value === undefined || value === null || value === '') return [];
  return [value];
};

const normalizeType = (value) => {
  const key = String(value ?? '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '_')
    .replace(/-/g, '_');
  return TYPE_ALIASES[key] || (QUESTION_TYPES.includes(key) ? key : 'MCQ');
};

const normalizeOptions = (raw, type) => {
  if (!['MCQ', 'MULTI', 'TRUE_FALSE', 'POLL'].includes(type)) return [];

  let options = asArray(raw.options)
    .slice(0, 4)
    .map((option, index) => {
      if (typeof option === 'string') {
        return { id: OPTION_IDS[index], text: option, isCorrect: false };
      }
      return {
        id: OPTION_IDS[index],
        text: asString(option?.text ?? option?.label ?? option?.value, 120),
        isCorrect: Boolean(option?.isCorrect ?? option?.correct),
      };
    });

  if (type === 'TRUE_FALSE') {
    const answer = asString(raw.correctAnswer ?? raw.answer, 20).toLowerCase();
    if (options.length !== 2 || options.some((option) => !option.text)) {
      options = [
        { id: 'a', text: 'True', isCorrect: answer.startsWith('t') },
        { id: 'b', text: 'False', isCorrect: answer.startsWith('f') },
      ];
    }
    if (!options.some((option) => option.isCorrect) && answer) {
      options = options.map((option, index) => ({
        ...option,
        isCorrect: index === (answer.startsWith('t') ? 0 : 1),
      }));
    }
  }

  if (type === 'MCQ' || type === 'MULTI') {
    const correctIndexes = asArray(raw.correctIndexes ?? raw.correctIndex)
      .map((value) => Number(value))
      .filter((value) => Number.isInteger(value));
    if (correctIndexes.length) {
      options = options.map((option, index) => ({
        ...option,
        isCorrect: correctIndexes.includes(index),
      }));
    } else if (!options.some((option) => option.isCorrect) && raw.correctAnswer != null) {
      const answer = asString(raw.correctAnswer, 120).toLowerCase();
      options = options.map((option) => ({
        ...option,
        isCorrect:
          option.text.toLowerCase() === answer || option.id.toLowerCase() === answer,
      }));
    }
  }

  if (type === 'POLL') {
    options = options.map((option) => ({ ...option, isCorrect: false }));
  }

  return options;
};

const normalizeDraft = (raw, index, meta) => {
  const type = normalizeType(raw.type ?? meta.types[index % meta.types.length]);
  const options = normalizeOptions(raw, type);

  const acceptedAnswers =
    type === 'TYPE_ANSWER'
      ? asArray(raw.acceptedAnswers ?? raw.acceptedAnswer ?? raw.answer)
          .map((answer) => asString(answer, 60))
          .filter(Boolean)
          .slice(0, 5)
      : [];

  const rawSlider = raw.slider || {};
  const slider =
    type === 'SLIDER'
      ? {
          min: Number(rawSlider.min ?? 0),
          max: Number(rawSlider.max ?? 100),
          step: Number(rawSlider.step ?? 1),
          correctValue: Number(rawSlider.correctValue ?? raw.correctValue ?? 50),
          tolerance: Number(rawSlider.tolerance ?? raw.tolerance ?? 5),
          unit: asString(rawSlider.unit ?? raw.unit, 20),
        }
      : undefined;

  const difficulty = DIFFICULTIES.includes(String(raw.difficulty).toUpperCase())
    ? String(raw.difficulty).toUpperCase()
    : meta.difficulty;

  const bloom = BLOOM_TAGS.includes(raw.bloomTag) ? raw.bloomTag : 'Understand';

  return {
    type,
    text: asString(raw.text ?? raw.question, 200),
    imageUrl: '',
    options,
    acceptedAnswers,
    slider,
    timeLimitSec: Number.isInteger(Number(raw.timeLimitSec))
      ? Math.min(120, Math.max(5, Number(raw.timeLimitSec)))
      : 20,
    pointsMultiplier: type === 'POLL' ? 0 : [0, 1, 2].includes(Number(raw.pointsMultiplier)) ? Number(raw.pointsMultiplier) : 1,
    difficulty,
    bloomTag: bloom,
    explanation: asString(raw.explanation, 300),
    order: index,
  };
};

const validateDrafts = (rawQuestions, meta) => {
  const normalized = asArray(rawQuestions)
    .slice(0, meta.count)
    .map((question, index) => normalizeDraft(question || {}, index, meta));

  const result = draftsSchema.safeParse(normalized);
  if (!result.success) {
    return {
      ok: false,
      errors: result.error.issues.map(
        (issue) => `${issue.path.join('.') || 'question'}: ${issue.message}`,
      ),
      drafts: normalized,
    };
  }

  return { ok: true, drafts: result.data, errors: [] };
};

export const extractPdfText = async (buffer) => {
  if (!buffer?.length) throw new AppError(400, 'INVALID_PDF', 'Upload a PDF file.');
  try {
    const parsed = await pdfParse(buffer);
    const text = String(parsed.text || '')
      .replace(/\s+/g, ' ')
      .trim();
    if (text.length < 200) {
      throw new AppError(
        400,
        'PDF_NO_TEXT',
        'This PDF has too little selectable text. Scanned PDFs need OCR.',
      );
    }
    return text.slice(0, AI_TEXT_LIMIT);
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(400, 'INVALID_PDF', 'Could not read that PDF.');
  }
};

const buildPrompt = ({ topic, sourceText, count, types, difficulty, repair }) => {
  const example = {
    questions: [
      {
        type: 'MCQ',
        text: 'What is the capital of Japan?',
        options: [
          { id: 'a', text: 'Tokyo', isCorrect: true },
          { id: 'b', text: 'Kyoto', isCorrect: false },
          { id: 'c', text: 'Osaka', isCorrect: false },
        ],
        acceptedAnswers: [],
        slider: null,
        timeLimitSec: 20,
        pointsMultiplier: 1,
        difficulty: 'EASY',
        bloomTag: 'Remember',
        explanation: 'Tokyo has been the capital since 1868.',
      },
    ],
  };

  return `You are an expert quiz writer for a classroom live-quiz game.

Generate exactly ${count} questions.
Allowed types: ${types.join(', ')}.
Difficulty: ${difficulty}.
Topic: ${topic || 'Use the source document below.'}

Rules:
- Return ONLY a JSON object shaped like ${JSON.stringify(example)}. No markdown, no commentary.
- Question text <= 120 characters. Option text <= 60 characters.
- MCQ and TRUE_FALSE: 2-4 options with exactly one isCorrect: true.
- MULTI: 2-4 options with at least one correct (usually two).
- POLL: 2-4 options, all isCorrect false, pointsMultiplier 0.
- TYPE_ANSWER: acceptedAnswers has 1-5 alternatives; options empty.
- SLIDER: slider { min, max, step, correctValue, tolerance, unit }; options empty.
- timeLimitSec between 10 and 30. pointsMultiplier 1 (or 2 for hard).
- bloomTag one of: ${BLOOM_TAGS.join(', ')}.
- Vary question types across the requested mix.
${sourceText ? `\nSource document (use only this material):\n${sourceText}` : ''}
${repair?.length ? `\nYour previous JSON failed validation:\n- ${repair.join('\n- ')}\nReturn the full corrected JSON object only.` : ''}`;
};

const parseJsonResponse = (text) => {
  const cleaned = String(text || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```$/i, '')
    .trim();
  const parsed = JSON.parse(cleaned);
  if (Array.isArray(parsed)) return { questions: parsed };
  return { questions: parsed.questions };
};

const isOpenRouter = () => env.aiBaseUrl.includes('openrouter.ai');
const isTokenRouter = () => env.aiBaseUrl.includes('tokenrouter.com');

const callOpenAiCompatible = async ({ prompt }) => {
  const base = env.aiBaseUrl.replace(/\/+$/, '');
  const endpoint = base.endsWith('/chat/completions')
    ? base
    : `${base}/chat/completions`;

  let response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.aiApiKey}`,
        ...(isOpenRouter()
          ? {
              'HTTP-Referer': env.clientUrls[0] || 'http://localhost:5173',
              'X-Title': 'QuizBlitz',
            }
          : {}),
      },
      body: JSON.stringify({
        model: env.aiModel,
        messages: [
          {
            role: 'system',
            content:
              'You are an expert quiz writer. Return only the requested JSON object, with no markdown or commentary.',
          },
          { role: 'user', content: prompt },
        ],
        temperature: 0.7,
        response_format: { type: 'json_object' },
        max_tokens: 8192,
      }),
      signal: AbortSignal.timeout(120_000),
    });
  } catch (error) {
    throw new AppError(
      502,
      'AI_PROVIDER_ERROR',
      `Could not reach the AI provider: ${error.message}`,
    );
  }

  const bodyText = await response.text();
  if (!response.ok) {
    throw new AppError(
      502,
      'AI_PROVIDER_ERROR',
      `AI provider returned ${response.status}: ${bodyText.slice(0, 300)}`,
    );
  }

  let payload;
  try {
    payload = JSON.parse(bodyText);
  } catch {
    throw new AppError(502, 'AI_PROVIDER_ERROR', 'The AI provider returned unreadable JSON.');
  }

  const messageContent = payload?.choices?.[0]?.message?.content;
  const text =
    typeof messageContent === 'string'
      ? messageContent
      : messageContent
        ? JSON.stringify(messageContent)
        : '';

  if (!text) {
    throw new AppError(
      502,
      'AI_PROVIDER_ERROR',
      'The AI provider returned no text (the prompt may have been blocked).',
    );
  }

  let parsed;
  try {
    parsed = parseJsonResponse(text);
  } catch {
    throw new AppError(502, 'AI_PROVIDER_ERROR', 'The AI provider did not return valid JSON.');
  }

  return {
    questions: parsed.questions,
    tokensUsed: payload?.usage?.total_tokens || 0,
  };
};

const callGeminiNative = async ({ prompt }) => {
  let response;
  try {
    response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        env.aiModel,
      )}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': env.aiApiKey,
        },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.7,
            responseMimeType: 'application/json',
            maxOutputTokens: 8192,
          },
        }),
        signal: AbortSignal.timeout(60_000),
      },
    );
  } catch (error) {
    throw new AppError(502, 'AI_PROVIDER_ERROR', `Could not reach Gemini: ${error.message}`);
  }

  const bodyText = await response.text();
  if (!response.ok) {
    throw new AppError(
      502,
      'AI_PROVIDER_ERROR',
      `Gemini returned ${response.status}: ${bodyText.slice(0, 300)}`,
    );
  }

  let payload;
  try {
    payload = JSON.parse(bodyText);
  } catch {
    throw new AppError(502, 'AI_PROVIDER_ERROR', 'Gemini returned an unreadable response.');
  }

  const text = payload?.candidates?.[0]?.content?.parts
    ?.map((part) => part.text || '')
    .join('');
  if (!text) {
    throw new AppError(
      502,
      'AI_PROVIDER_ERROR',
      'Gemini returned no text (the prompt may have been blocked).',
    );
  }

  let parsed;
  try {
    parsed = parseJsonResponse(text);
  } catch {
    throw new AppError(502, 'AI_PROVIDER_ERROR', 'Gemini did not return valid JSON.');
  }

  return {
    questions: parsed.questions,
    tokensUsed: payload?.usageMetadata?.totalTokenCount || 0,
  };
};

const callGemini = async ({ prompt }) => {
  if (!env.aiApiKey) {
    throw new AppError(
      502,
      'AI_PROVIDER_ERROR',
      'AI_API_KEY (or GEMINI_API_KEY) is not configured.',
    );
  }
  return env.aiBaseUrl ? callOpenAiCompatible({ prompt }) : callGeminiNative({ prompt });
};

const mockQuestion = (type, topic, index, difficulty) => {
  const shortTopic = asString(topic || 'the document', 60);
  const bloomTags = ['Remember', 'Understand', 'Apply', 'Analyze'];
  const base = {
    difficulty,
    bloomTag: bloomTags[index % bloomTags.length],
    explanation: 'Mock draft generated without an AI key. Review before use.',
    timeLimitSec: 20,
    pointsMultiplier: 1,
  };

  switch (type) {
    case 'MULTI':
      return {
        ...base,
        type,
        text: `Which statements about ${shortTopic} are correct?`,
        options: [
          { id: 'a', text: 'Statement one is correct', isCorrect: true },
          { id: 'b', text: 'Statement two is correct', isCorrect: true },
          { id: 'c', text: 'This one is not a condition', isCorrect: false },
        ],
      };
    case 'TRUE_FALSE':
      return {
        ...base,
        type,
        text: `${shortTopic} is the main topic of this question.`,
        options: [
          { id: 'a', text: 'True', isCorrect: true },
          { id: 'b', text: 'False', isCorrect: false },
        ],
      };
    case 'TYPE_ANSWER':
      return {
        ...base,
        type,
        text: `Type one key term related to ${shortTopic}.`,
        acceptedAnswers: ['term', 'key term'],
      };
    case 'POLL':
      return {
        ...base,
        type,
        text: `Which part of ${shortTopic} should we discuss first?`,
        pointsMultiplier: 0,
        options: [
          { id: 'a', text: 'Foundations', isCorrect: false },
          { id: 'b', text: 'Examples', isCorrect: false },
          { id: 'c', text: 'Exam practice', isCorrect: false },
        ],
      };
    case 'SLIDER':
      return {
        ...base,
        type,
        text: `How confident are you about ${shortTopic}? (0-100)`,
        slider: { min: 0, max: 100, step: 1, correctValue: 50, tolerance: 10, unit: '%' },
      };
    case 'MCQ':
    default:
      return {
        ...base,
        type: 'MCQ',
        text: `Which option best describes ${shortTopic}?`,
        options: [
          { id: 'a', text: 'The correct description', isCorrect: true },
          { id: 'b', text: 'A plausible distractor', isCorrect: false },
          { id: 'c', text: 'Another distractor', isCorrect: false },
        ],
      };
  }
};

const callMock = ({ topic, count, types, difficulty }) => ({
  questions: Array.from({ length: count }, (_, index) =>
    mockQuestion(types[index % types.length], topic, index, difficulty),
  ),
  tokensUsed: 0,
});

const chooseProvider = () => {
  if (env.aiProvider === 'mock' || !env.aiApiKey) return 'mock';
  if (isOpenRouter()) return 'openrouter';
  if (isTokenRouter()) return 'tokenrouter';
  return 'gemini';
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const TEMPORARY_PROVIDER_ERROR = /returned (429|500|502|503|504)/;

const callProvider = async (args) => {
  const provider = chooseProvider();
  if (provider === 'mock') {
    return { ...callMock(args), provider };
  }

  const prompt = buildPrompt(args);
  let lastError;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const result = await callGemini({ prompt });
      return { ...result, provider };
    } catch (error) {
      lastError = error;
      if (!TEMPORARY_PROVIDER_ERROR.test(error.message) || attempt === 2) {
        throw error;
      }
      await sleep(700 * (attempt + 1));
    }
  }

  throw lastError;
};

export const generateQuestions = async ({
  hostId,
  topic,
  pdfBuffer,
  count = 10,
  types = ['MCQ'],
  difficulty = 'MEDIUM',
}) => {
  const cleanTopic = asString(topic, 200);
  const sourceText = pdfBuffer ? await extractPdfText(pdfBuffer) : '';
  if (!cleanTopic && !sourceText) {
    throw new AppError(400, 'TOPIC_REQUIRED', 'Enter a topic or upload a PDF.');
  }

  const total = Math.min(20, Math.max(1, Number(count) || 10));
  const cleanTypes = [...new Set(types.filter((type) => QUESTION_TYPES.includes(type)))];
  if (!cleanTypes.length) cleanTypes.push('MCQ');
  const cleanDifficulty = DIFFICULTIES.includes(difficulty) ? difficulty : 'MEDIUM';
  const provider = chooseProvider();

  const job = await AiJob.create({
    hostId,
    source: pdfBuffer ? 'PDF' : 'TOPIC',
    status: 'PENDING',
    topic: cleanTopic,
    count: total,
    types: cleanTypes,
    difficulty: cleanDifficulty,
    provider,
  });

  try {
    let drafts = null;
    let lastErrors = [];
    let tokensUsed = 0;

    for (let attempt = 0; attempt < 2; attempt += 1) {
      const result = await callProvider({
        topic: cleanTopic,
        sourceText,
        count: total,
        types: cleanTypes,
        difficulty: cleanDifficulty,
        repair: attempt === 0 ? [] : lastErrors,
      });
      tokensUsed += result.tokensUsed || 0;
      const validation = validateDrafts(result.questions, {
        count: total,
        types: cleanTypes,
        difficulty: cleanDifficulty,
      });
      if (validation.ok) {
        drafts = validation.drafts;
        break;
      }
      lastErrors = validation.errors;
      logger.warn(`AI draft validation attempt ${attempt + 1} failed: ${lastErrors.join('; ')}`);
    }

    if (!drafts) {
      throw new AppError(
        422,
        'AI_INVALID_OUTPUT',
        'The AI kept returning invalid questions. Try a narrower topic or upload a cleaner PDF.',
      );
    }

    job.status = 'DONE';
    job.draftQuestions = drafts;
    job.tokensUsed = tokensUsed;
    await job.save();

    return {
      aiJobId: String(job._id),
      provider,
      difficulty: cleanDifficulty,
      questions: drafts,
    };
  } catch (error) {
    job.status = 'FAILED';
    job.error = error.message;
    await job.save().catch(() => {});
    throw error;
  }
};

export const regenerateQuestion = async ({
  question,
  type,
  difficulty = 'MEDIUM',
  topic = '',
}) => {
  const context = asString(question?.text, 200) || asString(topic, 200);
  const provider = chooseProvider();
  const types = [type];

  const result = await callProvider({
    topic: context,
    sourceText: '',
    count: 1,
    types,
    difficulty: DIFFICULTIES.includes(difficulty) ? difficulty : 'MEDIUM',
    repair: [],
  });

  const validation = validateDrafts(result.questions, {
    count: 1,
    types,
    difficulty: DIFFICULTIES.includes(difficulty) ? difficulty : 'MEDIUM',
  });

  if (!validation.ok) {
    throw new AppError(422, 'AI_INVALID_OUTPUT', 'The regenerated question was invalid.');
  }

  return { provider, question: validation.drafts[0] };
};

export const getJob = async (id, hostId) => {
  const job = await AiJob.findOne({ _id: id, hostId });
  if (!job) throw new AppError(404, 'AI_JOB_NOT_FOUND', 'That AI job does not exist.');
  return job.toJSON();
};
