import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface AuthFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  id: string;
  label: string;
  error?: string;
  helperText?: string;
  rightSlot?: ReactNode;
}

/**
 * Accessible customer auth text input built on Aurevia Client surface & accent tokens.
 */
export const AuthField = forwardRef<HTMLInputElement, AuthFieldProps>(
  (
    {
      id,
      label,
      error,
      helperText,
      rightSlot,
      className,
      required,
      'aria-describedby': externalDescribedBy,
      ...props
    },
    ref,
  ) => {
    const errorId = `${id}-error`;
    const helperId = `${id}-helper`;

    const describedByParts = [
      externalDescribedBy,
      helperText ? helperId : undefined,
      error ? errorId : undefined,
    ].filter(Boolean);

    return (
      <div className="min-w-0 space-y-1.5">
        <label htmlFor={id} className="block text-sm font-medium text-ivory/90">
          {label}
          {required && (
            <span className="ml-1 text-accent" aria-hidden="true">
              *
            </span>
          )}
        </label>

        <div className="relative">
          <input
            ref={ref}
            id={id}
            required={required}
            aria-invalid={Boolean(error) || props['aria-invalid'] || undefined}
            aria-describedby={describedByParts.length > 0 ? describedByParts.join(' ') : undefined}
            className={cn(
              'h-11 w-full rounded-lg border bg-surface-dark px-3.5 text-sm text-ivory placeholder:text-muted-foreground/75 transition-colors',
              'focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/40',
              'disabled:cursor-not-allowed disabled:opacity-60',
              error ? 'border-red-400/70 focus:border-red-400 focus:ring-red-400/35' : 'border-surface-border',
              rightSlot ? 'pr-11' : '',
              className,
            )}
            {...props}
          />
          {rightSlot && (
            <div className="absolute inset-y-0 right-1.5 flex items-center">{rightSlot}</div>
          )}
        </div>

        {helperText && (
          <p id={helperId} className="text-xs text-muted-foreground">
            {helperText}
          </p>
        )}

        {error && (
          <p id={errorId} className="text-xs font-medium text-red-300" role="alert">
            {error}
          </p>
        )}
      </div>
    );
  },
);

AuthField.displayName = 'AuthField';

interface PasswordVisibilityToggleProps {
  visible: boolean;
  onToggle: () => void;
  disabled?: boolean;
  showLabel?: string;
  hideLabel?: string;
}

export function PasswordVisibilityToggle({
  visible,
  onToggle,
  disabled,
  showLabel = 'Show password',
  hideLabel = 'Hide password',
}: PasswordVisibilityToggleProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={disabled}
      aria-label={visible ? hideLabel : showLabel}
      aria-pressed={visible}
      className="inline-flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-white/10 hover:text-ivory focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:pointer-events-none disabled:opacity-50"
    >
      {visible ? (
        <EyeOff className="h-4 w-4" aria-hidden="true" />
      ) : (
        <Eye className="h-4 w-4" aria-hidden="true" />
      )}
    </button>
  );
}
