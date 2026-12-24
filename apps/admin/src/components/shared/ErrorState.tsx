import { RefreshCw } from 'lucide-react';
import { Alert, Button } from '@/components/ui';

export interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  onDismiss?: () => void;
  retryLabel?: string;
}

/**
 * Consistent accessible error recovery banner with Retry and Dismiss actions.
 */
export function ErrorState({
  title = 'Unable to load records',
  message,
  onRetry,
  onDismiss,
  retryLabel = 'Retry',
}: ErrorStateProps) {
  return (
    <Alert
      variant="error"
      title={title}
      onDismiss={onDismiss}
      dismissLabel="Dismiss error"
    >
      <p>{message}</p>
      {onRetry && (
        <div className="mt-3">
          <Button
            variant="outline"
            size="sm"
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={onRetry}
          >
            {retryLabel}
          </Button>
        </div>
      )}
    </Alert>
  );
}
