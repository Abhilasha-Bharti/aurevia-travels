import { cn } from '@/lib/utils';
import { Loader2 } from 'lucide-react';

export function LoadingState({ className, text = 'Loading...' }: { className?: string; text?: string }) {
  return (
    <div className={cn('flex min-h-[40vh] flex-col items-center justify-center space-y-4', className)}>
      <div className="relative">
        <div className="absolute inset-0 rounded-full blur-md bg-primary/30 animate-pulse" />
        <Loader2 className="relative h-10 w-10 animate-spin text-primary" />
      </div>
      {text && <p className="text-sm font-medium text-muted-foreground animate-pulse">{text}</p>}
    </div>
  );
}

export function PageLoader() {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
      <LoadingState text="Preparing your experience..." />
    </div>
  );
}
