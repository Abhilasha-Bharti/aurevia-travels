import { forwardRef, type LabelHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export interface LabelProps extends LabelHTMLAttributes<HTMLLabelElement> {
  /** Renders an accessible required indicator alongside the label text */
  required?: boolean;
  /** Dims label visually when paired with a disabled control */
  disabled?: boolean;
}

/**
 * Accessible Label primitive for form controls.
 */
export const Label = forwardRef<HTMLLabelElement, LabelProps>(function Label(
  { required = false, disabled = false, className, children, ...props },
  ref,
) {
  return (
    <label
      ref={ref}
      className={cn(
        'block text-sm font-medium leading-5 text-slate-800',
        disabled && 'cursor-not-allowed text-slate-400',
        className,
      )}
      {...props}
    >
      {children}
      {required && (
        <>
          <span className="ml-1 font-semibold text-rose-600" aria-hidden="true">
            *
          </span>
          <span className="sr-only"> (required)</span>
        </>
      )}
    </label>
  );
});
