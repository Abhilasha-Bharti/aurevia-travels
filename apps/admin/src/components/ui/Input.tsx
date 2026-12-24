import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { FormField } from './FormField';
import {
  buildDescribedBy,
  CONTROL_BASE_CLASSES,
  CONTROL_NORMAL_STATE,
  CONTROL_ERROR_STATE,
} from './field-utils';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  leftAddon?: ReactNode;
  rightAddon?: ReactNode;
  wrapperClassName?: string;
}

/**
 * Accessible Input primitive supporting integrated labels, addons, helper text, and error states.
 */
export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  {
    id,
    type = 'text',
    label,
    error,
    helperText,
    required,
    disabled,
    leftAddon,
    rightAddon,
    wrapperClassName,
    className,
    'aria-describedby': ariaDescribedBy,
    'aria-invalid': ariaInvalid,
    ...props
  },
  ref,
) {
  const generatedId = useId();
  const inputId = id || generatedId;
  const hasError = Boolean(error);
  const describedBy = buildDescribedBy(inputId, {
    ariaDescribedBy,
    hasError,
    hasHelper: Boolean(helperText),
  });

  return (
    <FormField
      id={inputId}
      label={label}
      required={required}
      disabled={disabled}
      error={error}
      helperText={helperText}
      className={wrapperClassName}
    >
      <div className="relative flex items-center">
        {leftAddon && (
          <span
            className="pointer-events-none absolute left-3 flex items-center text-slate-500"
            aria-hidden="true"
          >
            {leftAddon}
          </span>
        )}
        <input
          ref={ref}
          id={inputId}
          type={type}
          required={required}
          disabled={disabled}
          aria-invalid={ariaInvalid ?? (hasError ? true : undefined)}
          aria-describedby={describedBy}
          className={cn(
            CONTROL_BASE_CLASSES,
            'min-h-[40px] px-3.5 py-2',
            hasError ? CONTROL_ERROR_STATE : CONTROL_NORMAL_STATE,
            leftAddon && 'pl-10',
            rightAddon && 'pr-11',
            className,
          )}
          {...props}
        />
        {rightAddon && (
          <span className="absolute right-2.5 flex items-center">{rightAddon}</span>
        )}
      </div>
    </FormField>
  );
});
