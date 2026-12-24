import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type BadgeVariant =
  | 'draft'
  | 'published'
  | 'archived'
  | 'featured'
  | 'default'
  | 'success'
  | 'warning'
  | 'error'
  | 'info'
  | 'neutral'
  | 'brand';

const variantClasses: Record<BadgeVariant, string> = {
  // Existing variants preserved for full backward compatibility
  draft: 'bg-amber-100 text-amber-800 border border-amber-200',
  published: 'bg-emerald-100 text-emerald-800 border border-emerald-200',
  archived: 'bg-gray-100 text-gray-600 border border-gray-200',
  featured: 'bg-violet-100 text-violet-800 border border-violet-200',
  default: 'bg-blue-100 text-blue-800 border border-blue-200',

  // Standardized semantic & brand variants
  success: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
  warning: 'bg-amber-50 text-amber-900 border border-amber-200',
  error: 'bg-rose-50 text-rose-800 border border-rose-200',
  info: 'bg-blue-50 text-blue-800 border border-blue-200',
  neutral: 'bg-slate-100 text-slate-700 border border-slate-200',
  brand: 'bg-primary-50 text-primary border border-primary-100',
};

const dotClasses: Record<BadgeVariant, string> = {
  draft: 'bg-amber-600',
  published: 'bg-emerald-600',
  archived: 'bg-gray-500',
  featured: 'bg-violet-600',
  default: 'bg-blue-600',
  success: 'bg-emerald-600',
  warning: 'bg-amber-600',
  error: 'bg-rose-600',
  info: 'bg-blue-600',
  neutral: 'bg-slate-500',
  brand: 'bg-accent-600',
};

const SEMANTIC_VARIANTS = new Set<BadgeVariant>(['success', 'warning', 'error', 'info']);

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  /** Optional leading icon so status is reinforced visually beyond color */
  icon?: ReactNode;
  /** Optional status indicator dot (defaults on for semantic variants) */
  dot?: boolean;
  children: ReactNode;
  className?: string;
}

/**
 * Status & metadata Badge primitive.
 * Backward compatible with existing catalog variants while adding accessible semantic variants.
 */
export function Badge({
  variant = 'default',
  icon,
  dot,
  children,
  className = '',
  ...props
}: BadgeProps) {
  const showDot = dot ?? SEMANTIC_VARIANTS.has(variant);

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium leading-4',
        variantClasses[variant],
        className,
      )}
      {...props}
    >
      {icon ? (
        <span className="inline-flex shrink-0 items-center" aria-hidden="true">
          {icon}
        </span>
      ) : (
        showDot && (
          <span
            className={cn('h-1.5 w-1.5 shrink-0 rounded-full', dotClasses[variant])}
            aria-hidden="true"
          />
        )
      )}
      <span>{children}</span>
    </span>
  );
}
