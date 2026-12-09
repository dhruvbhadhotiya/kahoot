import { Loader2 } from 'lucide-react';
import { cn } from '../../lib/cn.js';

export default function Spinner({ className, size = 20 }) {
  return (
    <Loader2
      className={cn('animate-spin text-brand', className)}
      style={{ width: size, height: size }}
      aria-hidden="true"
    />
  );
}
