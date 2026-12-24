import type { ReactNode } from 'react';
import { Card } from '@/components/ui';

export interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}

/**
 * Accessible empty-state card with contextual action or filter reset slot.
 */
export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <Card padding="lg" elevation="flat" className="border-dashed bg-white text-center">
      <div className="mx-auto flex max-w-md flex-col items-center py-6">
        <div
          aria-hidden="true"
          className="flex h-12 w-12 items-center justify-center rounded-2xl border border-ivory-border bg-ivory text-primary"
        >
          {icon}
        </div>
        <h3 className="mt-4 font-display text-base font-semibold text-slate-900">{title}</h3>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{description}</p>
        {action && <div className="mt-5 flex flex-wrap justify-center gap-3">{action}</div>}
      </div>
    </Card>
  );
}
