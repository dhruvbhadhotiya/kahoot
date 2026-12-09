import { Link } from 'react-router-dom';
import { Zap } from 'lucide-react';
import { cn } from '../../lib/cn.js';

/**
 * Wordmark. `invert` is for the purple auth panel; `to=null` renders a plain div.
 */
export default function Logo({ to = '/', invert = false, className, compact = false }) {
  const mark = (
    <span
      className={cn(
        'grid place-items-center rounded-xl',
        compact ? 'h-9 w-9' : 'h-10 w-10',
        invert ? 'bg-white text-brand' : 'bg-brand text-[#FFD84D]',
      )}
    >
      <Zap className={compact ? 'h-5 w-5' : 'h-5 w-5'} strokeWidth={2.6} fill="currentColor" />
    </span>
  );

  const content = (
    <span className="flex items-center gap-2.5">
      {mark}
      <span
        className={cn(
          'font-display font-extrabold tracking-tight',
          compact ? 'text-lg' : 'text-xl',
          invert ? 'text-white' : 'text-ink',
        )}
      >
        Quiz<span className={invert ? 'text-[#FFD84D]' : 'text-brand'}>Blitz</span>
      </span>
    </span>
  );

  if (!to) return <span className={className}>{content}</span>;

  return (
    <Link to={to} className={cn('inline-flex items-center rounded-xl', className)} aria-label="QuizBlitz home">
      {content}
    </Link>
  );
}
