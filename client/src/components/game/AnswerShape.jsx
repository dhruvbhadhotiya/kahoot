import { cn } from '../../lib/cn.js';

export const ANSWER_STYLES = [
  { id: 'red', label: 'Triangle', colorClass: 'bg-answer-red', shape: 'triangle' },
  { id: 'blue', label: 'Diamond', colorClass: 'bg-answer-blue', shape: 'diamond' },
  { id: 'yellow', label: 'Circle', colorClass: 'bg-answer-yellow', shape: 'circle' },
  { id: 'green', label: 'Square', colorClass: 'bg-answer-green', shape: 'square' },
];

export function AnswerShape({ shape, className }) {
  const common = { fill: 'currentColor', 'aria-hidden': 'true' };
  return (
    <svg viewBox="0 0 24 24" className={cn('h-6 w-6', className)} {...common}>
      {shape === 'triangle' ? <path d="M12 2.6 22.6 21H1.4L12 2.6Z" /> : null}
      {shape === 'diamond' ? <path d="M12 1.8 22.2 12 12 22.2 1.8 12 12 1.8Z" /> : null}
      {shape === 'circle' ? <circle cx="12" cy="12" r="10.2" /> : null}
      {shape === 'square' ? <rect x="2.4" y="2.4" width="19.2" height="19.2" rx="2.4" /> : null}
    </svg>
  );
}

/**
 * The four answer tiles used on the projector mock and, from M3, the game.
 */
export function AnswerTile({ option, index, className }) {
  return (
    <div
      className={cn(
        'flex min-h-[64px] items-center gap-3 rounded-xl px-4 py-3 text-white',
        ANSWER_STYLES[index % ANSWER_STYLES.length].colorClass,
        className,
      )}
    >
      <AnswerShape shape={ANSWER_STYLES[index % ANSWER_STYLES.length].shape} className="h-5 w-5 shrink-0" />
      <span className="truncate font-semibold">{option}</span>
    </div>
  );
}
