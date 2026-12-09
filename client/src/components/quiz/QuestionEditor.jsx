import { Check, Plus, Trash2, X } from 'lucide-react';
import { cn } from '../../lib/cn.js';
import { optionIdFor, renumberOptions } from '../../lib/quizDraft.js';
import { QUESTION_TYPES, QUESTION_TYPE_MAP } from './questionMeta.jsx';
import Button from '../ui/Button.jsx';
import ImageUploadField from './ImageUploadField.jsx';

const NUMERIC_FIELDS = [
  { key: 'min', label: 'Min' },
  { key: 'max', label: 'Max' },
  { key: 'step', label: 'Step' },
  { key: 'correctValue', label: 'Correct value' },
  { key: 'tolerance', label: 'Tolerance (±)' },
];

function FieldError({ children }) {
  if (!children) return null;
  return (
    <p className="error-text" role="alert">
      {children}
    </p>
  );
}

function OptionRows({ question, error, onChange }) {
  const isPoll = question.type === 'POLL';
  const isMulti = question.type === 'MULTI';

  const updateOption = (index, patch) => {
    const options = question.options.map((option, optionIndex) =>
      optionIndex === index ? { ...option, ...patch } : option,
    );
    onChange({ options });
  };

  const markCorrect = (index, checked) => {
    const options = question.options.map((option, optionIndex) => {
      if (isMulti) {
        return optionIndex === index ? { ...option, isCorrect: checked } : option;
      }
      return { ...option, isCorrect: optionIndex === index };
    });
    onChange({ options });
  };

  const addOption = () => {
    if (question.options.length >= 4) return;
    onChange({
      options: [
        ...question.options,
        { id: optionIdFor(question.options.length), text: '', isCorrect: false },
      ],
    });
  };

  const removeOption = (index) => {
    if (question.options.length <= 2) return;
    let options = question.options.filter((_, optionIndex) => optionIndex !== index);
    options = renumberOptions(options);

    if (!isPoll && !isMulti && !options.some((option) => option.isCorrect)) {
      options[0] = { ...options[0], isCorrect: true };
    }
    if (!isPoll && isMulti && !options.some((option) => option.isCorrect)) {
      options[0] = { ...options[0], isCorrect: true };
    }
    onChange({ options });
  };

  if (question.type === 'TRUE_FALSE') {
    return (
      <div>
        <span className="label">Correct answer</span>
        <div className="grid grid-cols-2 gap-2">
          {question.options.map((option, index) => (
            <button
              key={option.id}
              type="button"
              onClick={() => markCorrect(index, true)}
              className={cn(
                'flex items-center justify-between rounded-xl border-2 px-4 py-3 text-left font-semibold transition',
                option.isCorrect
                  ? 'border-answer-green bg-answer-green/10 text-answer-green'
                  : 'border-line bg-white text-ink hover:border-brand/30',
              )}
            >
              {option.text}
              {option.isCorrect ? <Check className="h-4 w-4" /> : null}
            </button>
          ))}
        </div>
        <p className="hint">True/False always has exactly two options and one correct answer.</p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="label mb-0">
          {isPoll ? 'Poll options' : isMulti ? 'Options (check all correct)' : 'Options (pick one correct)'}
        </span>
        <span className="text-[11px] font-medium text-muted">2–4 options</span>
      </div>

      <div className="mt-2 space-y-1.5">
        {question.options.map((option, index) => (
          <div
            key={option.id}
            className={cn(
              'flex items-center gap-2 rounded-xl border p-1.5 pl-2.5 transition',
              option.isCorrect && !isPoll
                ? 'border-answer-green/50 bg-answer-green/5'
                : 'border-line bg-white',
            )}
          >
            {isPoll ? (
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-brand-soft text-xs font-bold text-brand">
                {String.fromCharCode(65 + index)}
              </span>
            ) : (
              <label className="grid h-8 w-8 shrink-0 cursor-pointer place-items-center">
                <input
                  type={isMulti ? 'checkbox' : 'radio'}
                  name={`correct-${question._key}`}
                  checked={Boolean(option.isCorrect)}
                  onChange={(event) => markCorrect(index, event.target.checked)}
                  className="h-4 w-4 cursor-pointer accent-[#26890C]"
                  aria-label={`Mark option ${String.fromCharCode(65 + index)} correct`}
                />
              </label>
            )}

            <input
              value={option.text}
              onChange={(event) => updateOption(index, { text: event.target.value })}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  if (question.options.length < 4) {
                    addOption();
                  } else {
                    event.currentTarget.blur();
                  }
                }
              }}
              maxLength={120}
              className="min-w-0 flex-1 border-0 bg-transparent py-1 text-sm font-medium text-ink placeholder:text-muted/50 focus:outline-none"
              placeholder={`Option ${String.fromCharCode(65 + index)}`}
              aria-label={`Option ${String.fromCharCode(65 + index)} text`}
            />

            <button
              type="button"
              onClick={() => removeOption(index)}
              disabled={question.options.length <= 2}
              className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted transition hover:bg-answer-red/10 hover:text-answer-red disabled:pointer-events-none disabled:opacity-30"
              aria-label={`Remove option ${String.fromCharCode(65 + index)}`}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>

      {question.options.length < 4 ? (
        <Button size="sm" variant="ghost" className="mt-2" onClick={addOption}>
          <Plus className="h-3.5 w-3.5" /> Add option
        </Button>
      ) : null}

      {isPoll ? (
        <p className="hint">Polls collect opinions only — no points and no correct answer.</p>
      ) : null}
      <FieldError>{error.options}</FieldError>
    </div>
  );
}

function AcceptedAnswers({ question, error, onChange }) {
  const answers = question.acceptedAnswers || [];

  const update = (index, value) => {
    onChange({
      acceptedAnswers: answers.map((answer, answerIndex) =>
        answerIndex === index ? value : answer,
      ),
    });
  };

  const add = () => {
    if (answers.length >= 5) return;
    onChange({ acceptedAnswers: [...answers, ''] });
  };

  const remove = (index) => {
    if (answers.length <= 1) return;
    onChange({ acceptedAnswers: answers.filter((_, answerIndex) => answerIndex !== index) });
  };

  return (
    <div>
      <span className="label">Accepted answers</span>
      <div className="space-y-1.5">
        {answers.map((answer, index) => (
          <div key={index} className="flex items-center gap-2">
            <input
              value={answer}
              onChange={(event) => update(index, event.target.value)}
              maxLength={60}
              className="field py-2 text-sm"
              placeholder={index === 0 ? 'Correct answer' : 'Another accepted spelling'}
              aria-label={`Accepted answer ${index + 1}`}
            />
            <button
              type="button"
              onClick={() => remove(index)}
              disabled={answers.length <= 1}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-answer-red/10 hover:text-answer-red disabled:pointer-events-none disabled:opacity-30"
              aria-label={`Remove accepted answer ${index + 1}`}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>

      {answers.length < 5 ? (
        <Button size="sm" variant="ghost" className="mt-2" onClick={add}>
          <Plus className="h-3.5 w-3.5" /> Add variant
        </Button>
      ) : null}
      <p className="hint">Matching ignores case, trims and collapses extra spaces.</p>
      <FieldError>{error.acceptedAnswers}</FieldError>
    </div>
  );
}

function SliderFields({ question, error, onChange }) {
  const slider = question.slider || {};
  const update = (key, value) =>
    onChange({
      slider: {
        ...slider,
        [key]: key === 'unit' ? value : Number(value),
      },
    });

  return (
    <div>
      <span className="label">Slider range</span>
      <div className="grid gap-2 sm:grid-cols-2">
        {NUMERIC_FIELDS.map((field) => (
          <label key={field.key} className="text-xs font-semibold text-muted">
            {field.label}
            <input
              type="number"
              value={slider[field.key] ?? ''}
              onChange={(event) => update(field.key, event.target.value)}
              className="field mt-1 py-2 text-sm"
            />
          </label>
        ))}
        <label className="text-xs font-semibold text-muted">
          Unit (optional)
          <input
            value={slider.unit || ''}
            onChange={(event) => update('unit', event.target.value)}
            maxLength={20}
            placeholder="kg, °C, years…"
            className="field mt-1 py-2 text-sm"
          />
        </label>
      </div>

      {Number.isFinite(Number(slider.min)) && Number.isFinite(Number(slider.max)) ? (
        <div className="mt-3 rounded-xl bg-canvas p-3">
          <input
            type="range"
            min={Number(slider.min)}
            max={Number(slider.max)}
            step={Number(slider.step) || 1}
            value={Number(slider.correctValue) || Number(slider.min)}
            readOnly
            className="w-full accent-brand"
            aria-label="Slider preview"
          />
          <div className="mt-1 flex justify-between text-[11px] font-medium text-muted">
            <span>
              {slider.min}
              {slider.unit ? ` ${slider.unit}` : ''}
            </span>
            <span className="text-brand">
              target {slider.correctValue}
              {slider.unit ? ` ${slider.unit}` : ''} (±{slider.tolerance})
            </span>
            <span>
              {slider.max}
              {slider.unit ? ` ${slider.unit}` : ''}
            </span>
          </div>
        </div>
      ) : null}

      <FieldError>{error.slider}</FieldError>
    </div>
  );
}

export default function QuestionEditor({
  question,
  index,
  error = {},
  onChange,
  onReplace,
}) {
  const meta = QUESTION_TYPE_MAP[question.type] || QUESTION_TYPE_MAP.MCQ;
  const isOptionType = ['MCQ', 'MULTI', 'TRUE_FALSE', 'POLL'].includes(question.type);

  return (
    <section className="card overflow-hidden">
      <div className="border-b border-line bg-canvas/60 px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg font-extrabold text-ink">
            Question {index + 1}
          </h2>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-brand">
            <meta.icon className="h-3.5 w-3.5" /> {meta.label}
          </span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
          {QUESTION_TYPES.map((type) => (
            <button
              key={type.value}
              type="button"
              onClick={() => onReplace(type.value)}
              title={type.hint}
              className={cn(
                'flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-left text-xs font-semibold transition',
                question.type === type.value
                  ? 'border-brand bg-white text-brand shadow-sm'
                  : 'border-transparent text-muted hover:bg-white hover:text-ink',
              )}
            >
              <type.icon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{type.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-5 px-4 py-5 sm:px-5">
        <div>
          <label className="label" htmlFor={`question-text-${index}`}>
            Question text
          </label>
          <textarea
            id={`question-text-${index}`}
            value={question.text}
            onChange={(event) => onChange({ text: event.target.value })}
            rows={3}
            maxLength={200}
            className={cn('field resize-y', error.text && 'border-answer-red')}
            placeholder="What do you want to ask?"
          />
          <div className="flex items-start justify-between gap-3">
            <FieldError>{error.text}</FieldError>
            <span className="mt-1.5 shrink-0 text-[11px] text-muted">
              {String(question.text || '').length}/200
            </span>
          </div>
        </div>

        <ImageUploadField
          label="Question image (optional)"
          value={question.imageUrl}
          onChange={(url) => onChange({ imageUrl: url })}
          hint="Shown on the projector above the answers."
        />

        {isOptionType ? (
          <OptionRows question={question} error={error} onChange={onChange} />
        ) : null}

        {question.type === 'TYPE_ANSWER' ? (
          <AcceptedAnswers question={question} error={error} onChange={onChange} />
        ) : null}

        {question.type === 'SLIDER' ? (
          <SliderFields question={question} error={error} onChange={onChange} />
        ) : null}

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <span className="label">Time limit</span>
            <div className="flex items-center gap-2">
              <input
                type="range"
                min={5}
                max={120}
                step={5}
                value={Number(question.timeLimitSec) || 20}
                onChange={(event) => onChange({ timeLimitSec: Number(event.target.value) })}
                className="w-full accent-brand"
                aria-label="Time limit in seconds"
              />
              <span className="w-12 shrink-0 rounded-lg bg-brand-soft px-2 py-1 text-center text-xs font-bold text-brand">
                {question.timeLimitSec}s
              </span>
            </div>
            <FieldError>{error.timeLimitSec}</FieldError>
          </div>

          <div>
            <span className="label">Points</span>
            <div className="flex rounded-xl border border-line bg-white p-1">
              {[0, 1, 2].map((multiplier) => (
                <button
                  key={multiplier}
                  type="button"
                  disabled={question.type === 'POLL'}
                  onClick={() => onChange({ pointsMultiplier: multiplier })}
                  className={cn(
                    'flex-1 rounded-lg px-2 py-1.5 text-xs font-bold transition disabled:opacity-40',
                    Number(question.pointsMultiplier) === multiplier
                      ? 'bg-brand text-white'
                      : 'text-muted hover:text-ink',
                  )}
                >
                  {multiplier === 0 ? 'None' : multiplier === 1 ? '1×' : '2×'}
                </button>
              ))}
            </div>
            <FieldError>{error.pointsMultiplier}</FieldError>
          </div>

          <div>
            <label className="label" htmlFor={`difficulty-${index}`}>
              Difficulty
            </label>
            <select
              id={`difficulty-${index}`}
              value={question.difficulty || 'MEDIUM'}
              onChange={(event) => onChange({ difficulty: event.target.value })}
              className="field py-2.5 text-sm"
            >
              <option value="EASY">Easy</option>
              <option value="MEDIUM">Medium</option>
              <option value="HARD">Hard</option>
            </select>
          </div>
        </div>

        <div>
          <label className="label" htmlFor={`explanation-${index}`}>
            Explanation (optional)
          </label>
          <textarea
            id={`explanation-${index}`}
            value={question.explanation || ''}
            onChange={(event) => onChange({ explanation: event.target.value })}
            rows={2}
            maxLength={300}
            className="field resize-y text-sm"
            placeholder="Shown with the answer at reveal."
          />
        </div>

        {meta.hint ? <p className="text-[11px] text-muted">Tip: {meta.hint}.</p> : null}
      </div>
    </section>
  );
}
