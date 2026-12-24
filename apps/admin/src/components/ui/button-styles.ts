import { cn } from '@/lib/utils';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'outline'
  | 'ghost'
  | 'destructive'
  | 'gold';

export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-primary text-white shadow-xs hover:bg-primary-700 active:bg-primary-900 focus-visible:ring-primary',
  secondary:
    'bg-ivory-subtle text-primary border border-ivory-border shadow-2xs hover:bg-[#EAE5DA] focus-visible:ring-primary',
  outline:
    'border border-slate-300 bg-white text-slate-800 shadow-2xs hover:bg-slate-50 hover:text-slate-900 focus-visible:ring-primary',
  ghost:
    'bg-transparent text-slate-700 hover:bg-slate-100 hover:text-slate-900 focus-visible:ring-primary',
  destructive:
    'bg-rose-600 text-white shadow-xs hover:bg-rose-700 active:bg-rose-800 focus-visible:ring-rose-600',
  gold:
    'bg-accent text-primary font-semibold shadow-xs hover:bg-accent-600 focus-visible:ring-primary',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'min-h-[36px] px-3 py-1.5 text-xs gap-1.5 rounded-md',
  md: 'min-h-[40px] px-4 py-2 text-sm gap-2 rounded-lg',
  lg: 'min-h-[44px] px-5 py-2.5 text-sm gap-2 rounded-lg',
  icon: 'h-10 w-10 p-0 rounded-lg justify-center',
};

/**
 * Generates consistent Aurevia button styling classes for both `<Button>` controls
 * and semantic navigation `<Link>` elements styled as actions.
 */
export function buttonVariants({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  className?: string;
} = {}): string {
  return cn(
    'inline-flex items-center justify-center font-medium transition-colors duration-fast',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
    'disabled:cursor-not-allowed disabled:opacity-55',
    variantClasses[variant],
    sizeClasses[size],
    fullWidth && 'w-full',
    className,
  );
}
