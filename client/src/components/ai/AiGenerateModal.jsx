import { useRef, useState } from 'react';
import { FileText, Sparkles, Trash2, Upload } from 'lucide-react';
import { aiApi } from '../../api/ai.js';
import { QUESTION_TYPES } from '../quiz/questionMeta.jsx';
import Modal from '../ui/Modal.jsx';
import Button from '../ui/Button.jsx';
import { cn } from '../../lib/cn.js';

const DIFFICULTIES = [
  { value: 'EASY', label: 'Easy' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'HARD', label: 'Hard' },
];

export default function AiGenerateModal({ open, onClose, onGenerated }) {
  const [topic, setTopic] = useState('');
  const [file, setFile] = useState(null);
  const [count, setCount] = useState(5);
  const [types, setTypes] = useState(['MCQ', 'TRUE_FALSE', 'TYPE_ANSWER']);
  const [difficulty, setDifficulty] = useState('MEDIUM');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const fileRef = useRef(null);

  const toggleType = (value) => {
    setTypes((previous) =>
      previous.includes(value)
        ? previous.filter((type) => type !== value)
        : [...previous, value],
    );
  };

  const handleFile = (event) => {
    const selected = event.target.files?.[0];
    event.target.value = '';
    if (!selected) return;
    if (!selected.name.toLowerCase().endsWith('.pdf')) {
      setError('Upload a PDF file.');
      return;
    }
    if (selected.size > 10 * 1024 * 1024) {
      setError('PDFs must be 10 MB or smaller.');
      return;
    }
    setError('');
    setFile(selected);
  };

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    if (!topic.trim() && !file) {
      setError('Enter a topic or upload a text-based PDF.');
      return;
    }
    if (!types.length) {
      setError('Choose at least one question type.');
      return;
    }
    if (count < 1 || count > 20) {
      setError('Generate between 1 and 20 questions.');
      return;
    }

    setLoading(true);
    try {
      const data = await aiApi.generate({
        topic: topic.trim(),
        file,
        count,
        types,
        difficulty,
      });
      onGenerated(data);
    } catch (generateError) {
      setError(generateError.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={loading ? undefined : onClose}
      title="Generate with AI"
      description="Drafts are validated, then reviewed by you before anything is saved."
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button type="submit" form="ai-generate-form" loading={loading}>
            <Sparkles className="h-4 w-4" /> Generate drafts
          </Button>
        </>
      }
    >
      <form id="ai-generate-form" onSubmit={submit} className="space-y-4" noValidate>
        {error ? (
          <p className="rounded-xl border border-answer-red/25 bg-answer-red/5 px-3 py-2 text-sm text-answer-red">
            {error}
          </p>
        ) : null}

        <div>
          <label htmlFor="ai-topic" className="label">
            Topic or instructions
          </label>
          <textarea
            id="ai-topic"
            value={topic}
            onChange={(event) => setTopic(event.target.value)}
            rows={3}
            maxLength={200}
            placeholder="e.g. Operating systems — deadlocks, conditions and prevention"
            className="field resize-y text-sm"
          />
          <p className="hint">Optional when you upload a PDF.</p>
        </div>

        <div>
          <span className="label">Or upload a PDF</span>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className={cn(
              'flex w-full items-center gap-3 rounded-xl border-2 border-dashed px-4 py-3 text-left transition',
              file
                ? 'border-brand/40 bg-brand-soft/40'
                : 'border-line bg-white hover:border-brand/40 hover:bg-brand-soft/20',
            )}
          >
            <span className="grid h-10 w-10 place-items-center rounded-lg bg-brand-soft text-brand">
              {file ? <FileText className="h-5 w-5" /> : <Upload className="h-5 w-5" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-ink">
                {file ? file.name : 'Choose a text-based PDF'}
              </span>
              <span className="block text-[11px] text-muted">
                Max 10 MB · scanned PDFs need OCR (not supported)
              </span>
            </span>
            {file ? (
              <span
                role="button"
                tabIndex={0}
                onClick={(event) => {
                  event.stopPropagation();
                  setFile(null);
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') setFile(null);
                }}
                className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-white hover:text-answer-red"
                aria-label="Remove PDF"
              >
                <Trash2 className="h-4 w-4" />
              </span>
            ) : null}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={handleFile}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="ai-count" className="label">
              Number of questions
            </label>
            <input
              id="ai-count"
              type="number"
              min={1}
              max={20}
              value={count}
              onChange={(event) => setCount(Number(event.target.value))}
              className="field text-sm"
            />
          </div>
          <div>
            <label htmlFor="ai-difficulty" className="label">
              Difficulty
            </label>
            <select
              id="ai-difficulty"
              value={difficulty}
              onChange={(event) => setDifficulty(event.target.value)}
              className="field text-sm"
            >
              {DIFFICULTIES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <span className="label">Question types</span>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {QUESTION_TYPES.map((type) => {
              const active = types.includes(type.value);
              return (
                <button
                  key={type.value}
                  type="button"
                  onClick={() => toggleType(type.value)}
                  className={cn(
                    'flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-left text-xs font-semibold transition',
                    active
                      ? 'border-brand bg-brand-soft text-brand'
                      : 'border-line bg-white text-muted hover:border-brand/30 hover:text-ink',
                  )}
                >
                  <type.icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{type.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <p className="rounded-xl bg-canvas px-3 py-2 text-[11px] leading-relaxed text-muted">
          With no Gemini key the server uses a deterministic mock generator so the flow is still
          demonstrable. Drafts never save automatically.
        </p>
      </form>
    </Modal>
  );
}
