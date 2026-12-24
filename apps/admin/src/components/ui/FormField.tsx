import type { ReactNode } from 'react';
import { Label } from './Label';
import { cn } from '@/lib/utils';

interface FormFieldProps {
  id: string;
  label?: string;
  required?: boolean;
  disabled?: boolean;
  error?: string;
  helperText?: string;
  className?: string;
  children: ReactNode;
}

/**
 * Shared accessible form-field wrapper unifying Label, control slot, helper text, and error messaging.
 */
export function FormField({
  id,
  label,
  required,
  disabled,
  error,
  helperText,
  className,
  children,
}: FormFieldProps) {
  const helperId = helperText ? `${id}-helper` : undefined;
  const errorId = error ? `${id}-error` : undefined;

  return (
    <div className={cn('space-y-1.5', className)}>
      {label && (
        <Label htmlFor={id} required={required} disabled={disabled}>
          {label}
        </Label>
      )}
      {children}
      {error && (
        <p id={errorId} role="alert" className="text-xs font-medium text-rose-700">
          {error}
        </p>
      )}
      {helperText && !error && (
        <p id={helperId} className="text-xs text-slate-600">
          {helperText}
        </p>
      )}
    </div>
  );
}
