import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui';

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface PaginationControlsProps {
  pagination: PaginationMeta | null;
  itemLabel: string;
  onPageChange: (nextPage: number) => void;
  prevId?: string;
  nextId?: string;
}

/**
 * Responsive pagination footer matching server pagination contracts.
 */
export function PaginationControls({
  pagination,
  itemLabel,
  onPageChange,
  prevId,
  nextId,
}: PaginationControlsProps) {
  if (!pagination || pagination.totalPages <= 1) {
    return null;
  }

  return (
    <nav
      aria-label={`${itemLabel} pagination`}
      className="flex flex-col items-center justify-between gap-3 rounded-xl border border-ivory-border bg-white px-4 py-3 shadow-xs sm:flex-row sm:px-5"
    >
      <p className="text-sm text-slate-600">
        Showing page{' '}
        <span className="font-semibold text-slate-900">{pagination.page}</span> of{' '}
        <span className="font-semibold text-slate-900">{pagination.totalPages}</span>{' '}
        <span className="text-slate-500">
          ({pagination.total} {itemLabel} total)
        </span>
      </p>

      <div className="flex items-center gap-2">
        <Button
          id={prevId}
          variant="outline"
          size="md"
          leftIcon={<ChevronLeft className="h-4 w-4" />}
          onClick={() => onPageChange(Math.max(1, pagination.page - 1))}
          disabled={!pagination.hasPrev}
        >
          Previous
        </Button>
        <Button
          id={nextId}
          variant="outline"
          size="md"
          rightIcon={<ChevronRight className="h-4 w-4" />}
          onClick={() => onPageChange(pagination.page + 1)}
          disabled={!pagination.hasNext}
        >
          Next
        </Button>
      </div>
    </nav>
  );
}
