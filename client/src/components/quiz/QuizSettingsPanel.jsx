import { Globe2, Lock } from 'lucide-react';
import { cn } from '../../lib/cn.js';
import ImageUploadField from './ImageUploadField.jsx';

export default function QuizSettingsPanel({ draft, errors = {}, onChange }) {
  const totalSeconds = draft.questions.reduce(
    (total, question) => total + (Number(question.timeLimitSec) || 0),
    0,
  );
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  return (
    <section className="card space-y-5 p-4" aria-label="Quiz settings">
      <div>
        <h2 className="font-display text-lg font-extrabold text-ink">Quiz settings</h2>
        <p className="mt-0.5 text-xs text-muted">Saved to your library with every edit.</p>
      </div>

      <div>
        <label className="label" htmlFor="quiz-subject">
          Subject
        </label>
        <input
          id="quiz-subject"
          value={draft.subject || ''}
          onChange={(event) => onChange({ subject: event.target.value })}
          maxLength={50}
          className={cn('field py-2.5 text-sm', errors.subject && 'border-answer-red')}
          placeholder="Computer Science"
        />
        {errors.subject ? <p className="error-text">{errors.subject}</p> : null}
      </div>

      <div>
        <label className="label" htmlFor="quiz-description">
          Description
        </label>
        <textarea
          id="quiz-description"
          value={draft.description || ''}
          onChange={(event) => onChange({ description: event.target.value })}
          rows={3}
          maxLength={500}
          className={cn('field resize-y text-sm', errors.description && 'border-answer-red')}
          placeholder="What is this quiz about?"
        />
        <div className="flex items-start justify-between gap-2">
          {errors.description ? <p className="error-text">{errors.description}</p> : <span />}
          <span className="mt-1.5 text-[11px] text-muted">
            {String(draft.description || '').length}/500
          </span>
        </div>
      </div>

      <div>
        <span className="label">Visibility</span>
        <div className="grid grid-cols-2 gap-2">
          {[
            {
              value: 'PRIVATE',
              label: 'Private',
              hint: 'Only you',
              icon: Lock,
            },
            {
              value: 'PUBLIC',
              label: 'Public',
              hint: 'In library',
              icon: Globe2,
            },
          ].map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => onChange({ visibility: option.value })}
              className={cn(
                'rounded-xl border-2 p-2.5 text-left transition',
                draft.visibility === option.value
                  ? 'border-brand bg-brand-soft/60'
                  : 'border-line bg-white hover:border-brand/30',
              )}
            >
              <option.icon
                className={cn(
                  'h-4 w-4',
                  draft.visibility === option.value ? 'text-brand' : 'text-muted',
                )}
              />
              <p className="mt-1.5 text-sm font-bold text-ink">{option.label}</p>
              <p className="text-[11px] text-muted">{option.hint}</p>
            </button>
          ))}
        </div>
      </div>

      <ImageUploadField
        label="Cover image"
        value={draft.coverUrl}
        onChange={(url) => onChange({ coverUrl: url })}
        hint="Optional. A 16:9 image looks best on cards."
      />

      <div className="rounded-xl border border-line bg-canvas/70 p-3">
        <dl className="space-y-1 text-xs">
          <div className="flex items-center justify-between">
            <dt className="text-muted">Questions</dt>
            <dd className="font-bold text-ink">{draft.questions.length}</dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-muted">Total play time</dt>
            <dd className="font-bold text-ink">
              {minutes > 0 ? `${minutes}m ` : ''}
              {seconds}s
            </dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-muted">Visibility</dt>
            <dd className="font-bold text-ink">
              {draft.visibility === 'PUBLIC' ? 'Public' : 'Private'}
            </dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
