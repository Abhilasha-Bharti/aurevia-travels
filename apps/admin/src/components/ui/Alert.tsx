import type { HTMLAttributes, ReactNode } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export type AlertVariant = 'info' | 'success' | 'warning' | 'error';

export interface AlertProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  variant?: AlertVariant;
  title?: ReactNode;
  icon?: ReactNode;
  onDismiss?: () => void;
  dismissLabel?: string;
}

const variantClasses: Record<AlertVariant, string> = {
  info: 'border-blue-200 bg-blue-50 text-blue-900',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  warning: 'border-amber-200 bg-amber-50 text-amber-900',
  error: 'border-rose-200 bg-rose-50 text-rose-900',
};

const iconColorClasses: Record<AlertVariant, string> = {
  info: 'text-blue-600',
  success: 'text-emerald-600',
  warning: 'text-amber-600',
  error: 'text-rose-600',
};

function DefaultAlertIcon({ variant }: { variant: AlertVariant }) {
  const iconClass = cn('h-5 w-5 shrink-0', iconColorClasses[variant]);
  switch (variant) {
    case 'success':
      return <CheckCircle2 className={iconClass} aria-hidden="true" />;
    case 'warning':
      return <AlertTriangle className={iconClass} aria-hidden="true" />;
    case 'error':
      return <AlertCircle className={iconClass} aria-hidden="true" />;
    default:
      return <Info className={iconClass} aria-hidden="true" />;
  }
}

/**
 * Accessible Alert feedback primitive.
 * Assigns `role="alert"` for warnings/errors and `role="status"` for informational/success updates.
 */
export function Alert({
  variant = 'info',
  title,
  icon,
  onDismiss,
  dismissLabel = 'Dismiss notification',
  role,
  className,
  children,
  ...props
}: AlertProps) {
  const computedRole = role ?? (variant === 'error' || variant === 'warning' ? 'alert' : 'status');

  return (
    <div
      role={computedRole}
      className={cn(
        'flex items-start justify-between gap-3 rounded-lg border px-4 py-3 text-sm shadow-2xs',
        variantClasses[variant],
        className,
      )}
      {...props}
    >
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 shrink-0" aria-hidden="true">
          {icon ?? <DefaultAlertIcon variant={variant} />}
        </span>
        <div className="space-y-0.5">
          {title && <p className="font-semibold leading-5">{title}</p>}
          <div className="leading-5">{children}</div>
        </div>
      </div>

      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label={dismissLabel}
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md opacity-70 transition-opacity hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
