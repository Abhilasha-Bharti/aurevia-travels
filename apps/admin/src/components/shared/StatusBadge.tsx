import { Archive, CheckCircle2, FileEdit, Sparkles } from 'lucide-react';
import type { DestinationStatusValue } from '@aurevia/shared-types';
import { Badge } from '@/components/ui';

const STATUS_META: Record<
  DestinationStatusValue,
  {
    label: string;
    variant: 'draft' | 'published' | 'archived';
    icon: typeof FileEdit;
  }
> = {
  draft: {
    label: 'Draft',
    variant: 'draft',
    icon: FileEdit,
  },
  published: {
    label: 'Published',
    variant: 'published',
    icon: CheckCircle2,
  },
  archived: {
    label: 'Archived',
    variant: 'archived',
    icon: Archive,
  },
};

export interface StatusBadgeProps {
  status: DestinationStatusValue;
  className?: string;
}

/**
 * Displays destination, hotel, or room lifecycle status with both text and icon cue.
 */
export function StatusBadge({ status, className }: StatusBadgeProps) {
  const meta = STATUS_META[status] ?? {
    label: status,
    variant: 'draft' as const,
    icon: FileEdit,
  };
  const Icon = meta.icon;

  return (
    <Badge
      variant={meta.variant}
      icon={<Icon className="h-3 w-3" aria-hidden="true" />}
      className={className}
    >
      {meta.label}
    </Badge>
  );
}

/**
 * Brand-styled indicator badge for featured destinations.
 */
export function FeaturedBadge({ className }: { className?: string }) {
  return (
    <Badge
      variant="featured"
      icon={<Sparkles className="h-3 w-3" aria-hidden="true" />}
      className={className}
    >
      Featured
    </Badge>
  );
}
