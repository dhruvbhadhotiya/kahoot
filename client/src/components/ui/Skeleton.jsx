import { cn } from '../../lib/cn.js';

export default function Skeleton({ className }) {
  return (
    <div
      className={cn('animate-pulse rounded-xl bg-brand-soft', className)}
      aria-hidden="true"
    />
  );
}
