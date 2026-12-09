import { useEffect, useState } from 'react';
import { Check, RefreshCw, Sparkles, Trash2 } from 'lucide-react';
import { aiApi } from '../../api/ai.js';
import { QUESTION_TYPE_MAP } from '../quiz/questionMeta.jsx';
import Modal from '../ui/Modal.jsx';
import Button from '../ui/Button.jsx';
import { cn } from '../../lib/cn.js';

const PROVIDER_LABELS = {
  mock: 'Mock AI',
  openrouter: 'OpenRouter',
  tokenrouter: 'TokenRouter',
  gemini: 'Gemini',
  openai: 'OpenAI',
};

const correctOptionText = (question) =>
  (question.options || [])
    .filter((option) => option.isCorrect)
    .map((option) => option.text)
    .join(', ');

export default function AiReviewModal({ open, data, onClose, onAccept }) {
  const [drafts, setDrafts] = useState([]);
  const [busyIndex, setBusyIndex] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open && data?.questions) {
      setDrafts(data.questions.map((question) => ({ ...question })));
      setError('');
    }
  }, [open, data]);

  const updateText = (index, text) => {
    setDrafts((previous) =>
      previous.map((question, questionIndex) =>
        questionIndex === index ? { ...question, text } : question,
      ),
    );
  };

  const remove = (index) => {
    setDrafts((previous) => previous.filter((_, questionIndex) => questionIndex !== index));
  };

  const regenerate = async (index) => {
    setBusyIndex(index);
    setError('');
    try {
      const response = await aiApi.regenerate({
        question: drafts[index],
        type: drafts[index].type,
        difficulty: drafts[index].difficulty,
      });
      setDrafts((previous) =>
        previous.map((question, questionIndex) =>
          questionIndex === index ? response.question : question,
        ),
      );
    } catch (regenerateError) {
      setError(regenerateError.message);
    } finally {
      setBusyIndex(null);
    }
  };

  const accept = () => {
    if (!drafts.length) return;
    onAccept(drafts);
  };

  return (
    <Modal
      open={open}
      onClose={busyIndex !== null ? undefined : onClose}
      title="Review AI drafts"
      description="Edit the wording, regenerate anything weak, then add the questions to your quiz."
      size="xl"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busyIndex !== null}>
            Cancel
          </Button>
          <Button onClick={accept} disabled={!drafts.length || busyIndex !== null}>
            <Sparkles className="h-4 w-4" /> Add {drafts.length} question{drafts.length === 1 ? '' : 's'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-brand-soft px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-brand">
            {PROVIDER_LABELS[data?.provider] || 'AI'}
          </span>
          <p className="text-xs text-muted">
            Drafts are validated but not saved. Nothing reaches the server until you add them and
            the quiz autosaves.
          </p>
        </div>

        {error ? (
          <p className="rounded-xl border border-answer-red/25 bg-answer-red/5 px-3 py-2 text-sm text-answer-red">
            {error}
          </p>
        ) : null}

        {drafts.map((question, index) => {
          const meta = QUESTION_TYPE_MAP[question.type] || QUESTION_TYPE_MAP.MCQ;
          const isOptionType = ['MCQ', 'MULTI', 'TRUE_FALSE', 'POLL'].includes(question.type);
          const correct = correctOptionText(question);

          return (
            <div key={index} className="rounded-2xl border border-line p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="grid h-7 w-7 place-items-center rounded-lg bg-brand-soft text-xs font-bold text-brand">
                  {index + 1}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-canvas px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-muted">
                  <meta.icon className="h-3 w-3" /> {meta.label}
                </span>
                <span className="rounded-full bg-canvas px-2 py-1 text-[10px] font-semibold text-muted">
                  {question.difficulty || 'MEDIUM'}
                  {question.bloomTag ? ` · ${question.bloomTag}` : ''}
                </span>
                <div className="ml-auto flex gap-1">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => regenerate(index)}
                    loading={busyIndex === index}
                    disabled={busyIndex !== null}
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Regenerate
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-answer-red hover:bg-answer-red/10"
                    onClick={() => remove(index)}
                    disabled={busyIndex !== null}
                    aria-label={`Remove draft ${index + 1}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>

              <label htmlFor={`ai-review-${index}`} className="sr-only">
                Question {index + 1} text
              </label>
              <textarea
                id={`ai-review-${index}`}
                value={question.text}
                onChange={(event) => updateText(index, event.target.value)}
                rows={2}
                maxLength={200}
                className="field mt-3 resize-y text-sm"
              />

              {isOptionType ? (
                <ul className="mt-3 grid gap-1 sm:grid-cols-2">
                  {(question.options || []).map((option) => (
                    <li
                      key={option.id}
                      className={cn(
                        'flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs',
                        option.isCorrect
                          ? 'bg-answer-green/10 font-semibold text-answer-green'
                          : 'bg-canvas text-muted',
                      )}
                    >
                      {option.isCorrect ? (
                        <Check className="h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <span className="h-3.5 w-3.5 shrink-0" />
                      )}
                      <span className="truncate">{option.text}</span>
                    </li>
                  ))}
                </ul>
              ) : null}

              {question.type === 'TYPE_ANSWER' ? (
                <p className="mt-2 text-xs text-muted">
                  Accepted: {(question.acceptedAnswers || []).join(' · ') || '—'}
                </p>
              ) : null}

              {question.type === 'SLIDER' && question.slider ? (
                <p className="mt-2 text-xs text-muted">
                  Range {question.slider.min}–{question.slider.max}
                  {question.slider.unit ? ` ${question.slider.unit}` : ''} · target{' '}
                  {question.slider.correctValue} (±{question.slider.tolerance})
                </p>
              ) : null}

              {correct ? (
                <p className="mt-2 text-[11px] font-semibold text-answer-green">
                  Correct: {correct}
                </p>
              ) : null}
              {question.explanation ? (
                <p className="mt-2 text-[11px] italic text-muted">{question.explanation}</p>
              ) : null}
            </div>
          );
        })}
      </div>
    </Modal>
  );
}
