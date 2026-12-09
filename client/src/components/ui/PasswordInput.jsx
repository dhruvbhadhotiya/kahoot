import { forwardRef, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { cn } from '../../lib/cn.js';

const PasswordInput = forwardRef(function PasswordInput(
  { label, error, hint, className, id, name, required, ...props },
  ref,
) {
  const [visible, setVisible] = useState(false);
  const inputId = id || name;
  const errorId = `${inputId}-error`;

  return (
    <div className={cn('w-full', className)}>
      {label ? (
        <label htmlFor={inputId} className="label">
          {label}
          {required ? <span className="text-answer-red"> *</span> : null}
        </label>
      ) : null}
      <div className="relative">
        <input
          ref={ref}
          id={inputId}
          name={name}
          type={visible ? 'text' : 'password'}
          className={cn(
            'field pr-12',
            error && 'border-answer-red focus:border-answer-red focus:ring-answer-red/15',
          )}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((value) => !value)}
          className="absolute right-1 top-1 grid h-10 w-10 place-items-center rounded-lg text-muted transition hover:bg-brand-soft hover:text-brand"
          aria-label={visible ? 'Hide password' : 'Show password'}
          tabIndex={-1}
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      {error ? (
        <p className="error-text" id={errorId} role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="hint">{hint}</p>
      ) : null}
    </div>
  );
});

export default PasswordInput;
