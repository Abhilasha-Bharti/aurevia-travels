import { forwardRef, useId, type TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';
import { FormField } from './FormField';
import {
  buildDescribedBy,
  CONTROL_BASE_CLASSES,
  CONTROL_NORMAL_STATE,
  CONTROL_ERROR_STATE,
} from './field-utils';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  helperText?: string;
  wrapperClassName?: string;
}

/**
 * Accessible Textarea primitive with integrated label association, helper text, and error handling.
 */
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  {
    id,
    label,
    error,
    helperText,
    required,
    disabled,
    rows = 3,
    wrapperClassName,
    className,
    'aria-describedby': ariaDescribedBy,
    'aria-invalid': ariaInvalid,
    ...props
  },
  ref,
) {
  const generatedId = useId();
  const textareaId = id || generatedId;
  const hasError = Boolean(error);
  const describedBy = buildDescribedBy(textareaId, {
    ariaDescribedBy,
    hasError,
    hasHelper: Boolean(helperText),
  });

  return (
    <FormField
      id={textareaId}
      label={label}
      required={required}
      disabled={disabled}
      error={error}
      helperText={helperText}
      className={wrapperClassName}
    >
      <textarea
        ref={ref}
        id={textareaId}
        rows={rows}
        required={required}
        disabled={disabled}
        aria-invalid={ariaInvalid ?? (hasError ? true : undefined)}
        aria-describedby={describedBy}
        className={cn(
          CONTROL_BASE_CLASSES,
          'px-3.5 py-2.5 leading-relaxed',
          hasError ? CONTROL_ERROR_STATE : CONTROL_NORMAL_STATE,
          className,
        )}
        {...props}
      />
    </FormField>
  );
});
