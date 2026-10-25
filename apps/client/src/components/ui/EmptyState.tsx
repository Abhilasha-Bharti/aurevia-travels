import { cn } from '@/lib/utils';
import { Map, AlertCircle } from 'lucide-react';
import { Button } from './Button';

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
  icon?: 'map' | 'alert';
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  className,
  icon = 'map',
}: EmptyStateProps) {
  return (
    <div className={cn('flex min-h-[40vh] flex-col items-center justify-center text-center p-8 rounded-2xl border border-border/30 bg-card/30', className)}>
      <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-secondary/50">
        {icon === 'map' ? (
          <Map className="h-10 w-10 text-muted-foreground" />
        ) : (
          <AlertCircle className="h-10 w-10 text-muted-foreground" />
        )}
      </div>
      <h3 className="font-heading text-2xl font-semibold text-foreground mb-2">{title}</h3>
      <p className="text-muted-foreground max-w-md mb-8">{description}</p>
      {actionLabel && onAction && (
        <Button onClick={onAction} variant="outline" size="lg">
          {actionLabel}
        </Button>
      )}
    </div>
  );
}
