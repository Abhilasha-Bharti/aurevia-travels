import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { buildDescribedBy } from './field-utils';

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: ReactNode;
  description?: string;
  error?: string;
  wrapperClassName?: string;
}

/**
 * Accessible Checkbox primitive with associated label, description, error state, and touch-friendly hit area.
 */
export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox(
  {
    id,
    label,
    description,
    error,
    disabled,
    required,
    wrapperClassName,
    className,
    'aria-describedby': ariaDescribedBy,
    'aria-invalid': ariaInvalid,
    ...props
  },
  ref,
) {
  const generatedId = useId();
  const checkboxId = id || generatedId;
  const hasError = Boolean(error);
  const hasDescription = Boolean(description);
  const describedBy = buildDescribedBy(checkboxId, {
    ariaDescribedBy,
    hasError,
    hasHelper: hasDescription,
  });

  return (
    <div className={cn('space-y-1', wrapperClassName)}>
      <div className="flex items-start gap-3">
        <input
          ref={ref}
          id={checkboxId}
          type="checkbox"
          required={required}
          disabled={disabled}
          aria-invalid={ariaInvalid ?? (hasError ? true : undefined)}
          aria-describedby={describedBy}
          className={cn(
            'mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-primary accent-primary transition-colors duration-fast',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2',
            'disabled:cursor-not-allowed disabled:opacity-50',
            hasError && 'border-rose-500 focus-visible:ring-rose-600',
            className,
          )}
          {...props}
        />
        {(label || description) && (
          <div className="text-sm leading-5">
            {label && (
              <label
                htmlFor={checkboxId}
                className={cn(
                  'font-medium text-slate-800 select-none',
                  disabled ? 'cursor-not-allowed text-slate-400' : 'cursor-pointer',
                )}
              >
                {label}
              </label>
            )}
            {description && !error && (
              <p id={`${checkboxId}-helper`} className="mt-0.5 text-xs text-slate-600">
                {description}
              </p>
            )}
          </div>
        )}
      </div>
      {error && (
        <p id={`${checkboxId}-error`} role="alert" className="pl-7 text-xs font-medium text-rose-700">
          {error}
        </p>
      )}
    </div>
  );
});
