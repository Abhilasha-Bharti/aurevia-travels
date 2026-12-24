import { forwardRef, useId, type SelectHTMLAttributes } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { FormField } from './FormField';
import {
  buildDescribedBy,
  CONTROL_BASE_CLASSES,
  CONTROL_NORMAL_STATE,
  CONTROL_ERROR_STATE,
} from './field-utils';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  helperText?: string;
  options?: readonly SelectOption[];
  placeholder?: string;
  wrapperClassName?: string;
}

/**
 * Accessible Select primitive supporting either an `options` array or native `<option>` children.
 */
export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  {
    id,
    label,
    error,
    helperText,
    required,
    disabled,
    options,
    placeholder,
    wrapperClassName,
    className,
    children,
    'aria-describedby': ariaDescribedBy,
    'aria-invalid': ariaInvalid,
    ...props
  },
  ref,
) {
  const generatedId = useId();
  const selectId = id || generatedId;
  const hasError = Boolean(error);
  const describedBy = buildDescribedBy(selectId, {
    ariaDescribedBy,
    hasError,
    hasHelper: Boolean(helperText),
  });

  return (
    <FormField
      id={selectId}
      label={label}
      required={required}
      disabled={disabled}
      error={error}
      helperText={helperText}
      className={wrapperClassName}
    >
      <div className="relative">
        <select
          ref={ref}
          id={selectId}
          required={required}
          disabled={disabled}
          aria-invalid={ariaInvalid ?? (hasError ? true : undefined)}
          aria-describedby={describedBy}
          className={cn(
            CONTROL_BASE_CLASSES,
            'min-h-[40px] appearance-none px-3.5 py-2 pr-9',
            hasError ? CONTROL_ERROR_STATE : CONTROL_NORMAL_STATE,
            className,
          )}
          {...props}
        >
          {placeholder && <option value="">{placeholder}</option>}
          {options
            ? options.map((opt) => (
                <option key={opt.value} value={opt.value} disabled={opt.disabled}>
                  {opt.label}
                </option>
              ))
            : children}
        </select>
        <ChevronDown
          className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
          aria-hidden="true"
        />
      </div>
    </FormField>
  );
});
