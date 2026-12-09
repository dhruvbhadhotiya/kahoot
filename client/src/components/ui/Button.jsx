import { forwardRef } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '../../lib/cn.js';

const variants = {
  primary: 'bg-brand text-white hover:bg-brand-dark shadow-press active:translate-y-px',
  secondary:
    'border border-line bg-white text-ink hover:border-brand/50 hover:text-brand active:translate-y-px',
  ghost: 'text-ink hover:bg-brand-soft',
  danger: 'bg-answer-red text-white hover:brightness-95 active:translate-y-px',
  yellow: 'bg-[#FFD84D] text-brand-deeper hover:brightness-95 shadow-press active:translate-y-px',
  'outline-light': 'border border-white/40 text-white hover:bg-white/10',
};

const sizes = {
  sm: 'h-9 px-3 text-sm',
  md: 'h-11 px-5 text-sm',
  lg: 'h-12 px-6 text-base',
  xl: 'h-14 px-8 text-lg',
};

const Button = forwardRef(function Button(
  {
    as: Component = 'button',
    variant = 'primary',
    size = 'md',
    loading = false,
    disabled = false,
    className,
    children,
    type = 'button',
    ...props
  },
  ref,
) {
  const isNativeButton = Component === 'button';
  const interactionProps = isNativeButton
    ? { type, disabled: disabled || loading }
    : { 'aria-disabled': disabled || loading || undefined };

  return (
    <Component
      ref={ref}
      {...interactionProps}
      className={cn(
        'inline-flex select-none items-center justify-center gap-2 rounded-xl font-semibold transition',
        'disabled:pointer-events-none disabled:opacity-55',
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
      {children}
    </Component>
  );
});

export default Button;
