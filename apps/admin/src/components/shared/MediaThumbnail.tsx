import { useState } from 'react';
import { resolveMediaUrl } from '@/lib/media-utils';
import { cn } from '@/lib/utils';

export interface MediaThumbnailProps {
  src?: string | null;
  alt: string;
  fallbackText: string;
  className?: string;
}

/**
 * Renders an entity cover thumbnail safely with a luxury monogram fallback
 * whenever no image URL exists or loading fails.
 */
export function MediaThumbnail({
  src,
  alt,
  fallbackText,
  className,
}: MediaThumbnailProps) {
  const resolved = src ? resolveMediaUrl(src) : '';
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const hasError = Boolean(resolved) && failedSrc === resolved;

  if (!resolved || hasError) {
    return (
      <div
        aria-hidden="true"
        className={cn(
          'flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-primary/15 bg-gradient-to-br from-primary to-primary-700 text-xs font-semibold tracking-wide text-accent shadow-xs',
          className,
        )}
      >
        {fallbackText.slice(0, 2).toUpperCase()}
      </div>
    );
  }

  return (
    <img
      src={resolved}
      alt={alt}
      loading="lazy"
      onError={() => setFailedSrc(resolved)}
      className={cn(
        'h-12 w-12 shrink-0 rounded-lg border border-ivory-border object-cover shadow-xs',
        className,
      )}
    />
  );
}
