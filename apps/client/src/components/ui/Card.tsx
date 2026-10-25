import type { HTMLAttributes, ElementType } from 'react';
import { cn } from '@/lib/utils';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  as?: ElementType;
}

export function Card({ className, as: Component = 'div', children, ...props }: CardProps) {
  return (
    <Component
      className={cn(
        'overflow-hidden rounded-xl bg-card text-card-foreground border border-border/50 shadow-sm transition-all hover:shadow-md hover:border-border/80',
        className
      )}
      {...props}
    >
      {children}
    </Component>
  );
}

export function CardContent({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('p-6', className)} {...props} />;
}
