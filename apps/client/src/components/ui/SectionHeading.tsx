import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export interface SectionHeadingProps extends HTMLAttributes<HTMLDivElement> {
  title: string;
  subtitle?: string;
  align?: 'left' | 'center' | 'right';
}

export function SectionHeading({
  title,
  subtitle,
  align = 'left',
  className,
  ...props
}: SectionHeadingProps) {
  return (
    <div
      className={cn(
        'mb-10 flex flex-col',
        align === 'center' && 'items-center text-center',
        align === 'right' && 'items-end text-right',
        align === 'left' && 'items-start text-left',
        className
      )}
      {...props}
    >
      {subtitle && (
        <span className="mb-2 text-sm font-semibold uppercase tracking-wider text-primary">
          {subtitle}
        </span>
      )}
      <h2 className="font-heading text-3xl font-bold tracking-tight sm:text-4xl">
        {title}
      </h2>
      <div
        className={cn(
          'mt-4 h-1 w-16 bg-primary',
          align === 'center' && 'mx-auto',
          align === 'right' && 'ml-auto'
        )}
      />
    </div>
  );
}
