import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { buttonVariants, type ButtonSize, type ButtonVariant } from './button-styles';

export type { ButtonSize, ButtonVariant };

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Visual hierarchy variant aligned to Aurevia Admin brand tokens */
  variant?: ButtonVariant;
  /** Size preset preserving accessible touch targets on mobile/desktop */
  size?: ButtonSize;
  /** Displays spinner, sets aria-busy, and disables interactions while true */
  isLoading?: boolean;
  /** Optional text replacing children while loading */
  loadingText?: string;
  /** Leading icon element (marked decorative when paired with label) */
  leftIcon?: ReactNode;
  /** Trailing icon element */
  rightIcon?: ReactNode;
  /** Expands button to 100% container width */
  fullWidth?: boolean;
}

/**
 * Accessible Button primitive.
 * Defaults `type="button"` to prevent unintended form submissions inside complex forms.
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    type = 'button',
    variant = 'primary',
    size = 'md',
    isLoading = false,
    loadingText,
    leftIcon,
    rightIcon,
    fullWidth = false,
    disabled,
    className,
    children,
    ...props
  },
  ref,
) {
  const isDisabled = Boolean(disabled || isLoading);

  return (
    <button
      ref={ref}
      type={type}
      disabled={isDisabled}
      aria-busy={isLoading || undefined}
      className={buttonVariants({ variant, size, fullWidth, className })}
      {...props}
    >
      {isLoading ? (
        <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
      ) : (
        leftIcon && (
          <span className="inline-flex shrink-0 items-center" aria-hidden="true">
            {leftIcon}
          </span>
        )
      )}
      <span>{isLoading && loadingText ? loadingText : children}</span>
      {!isLoading && rightIcon && (
        <span className="inline-flex shrink-0 items-center" aria-hidden="true">
          {rightIcon}
        </span>
      )}
    </button>
  );
});
