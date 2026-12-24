import type { ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';
import { cn } from '@/lib/utils';

export type AuthAlertVariant = 'error' | 'success' | 'info';

interface AuthAlertProps {
  variant?: AuthAlertVariant;
  children: ReactNode;
  className?: string;
  id?: string;
}

const VARIANT_STYLES: Record<AuthAlertVariant, string> = {
  error: 'border-red-400/35 bg-red-950/55 text-red-100',
  success: 'border-emerald-400/35 bg-emerald-950/55 text-emerald-100',
  info: 'border-accent/40 bg-accent/10 text-ivory',
};

/**
 * Accessible alert banner using Aurevia dark-navy high-contrast surfaces.
 */
export function AuthAlert({ variant = 'error', children, className, id }: AuthAlertProps) {
  const isError = variant === 'error';

  return (
    <div
      id={id}
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
      className={cn(
        'flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-sm leading-relaxed',
        VARIANT_STYLES[variant],
        className,
      )}
    >
      {variant === 'error' && (
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-300" aria-hidden="true" />
      )}
      {variant === 'success' && (
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
      )}
      {variant === 'info' && (
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
      )}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
