import type { IDestination } from '@aurevia/shared-types';
import { Badge } from '../../../components/ui/Badge';

interface DeleteConfirmModalProps {
  destination: IDestination;
  isOpen: boolean;
  isLoading: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Confirmation modal for archiving a destination.
 * Labels the action as "Archive" (not "Delete") to make the
 * soft-delete behavior clear to admin users.
 */
export function DeleteConfirmModal({
  destination,
  isOpen,
  isLoading,
  onConfirm,
  onCancel,
}: DeleteConfirmModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="archive-modal-title"
    >
      <div className="mx-4 w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-amber-100">
          <svg className="h-6 w-6 text-amber-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.962-.833-2.732 0L3.07 16.5c-.77.833.192 2.5 1.732 2.5z"
            />
          </svg>
        </div>

        <h2 id="archive-modal-title" className="mb-1 text-lg font-semibold text-gray-900">
          Archive destination?
        </h2>
        <p className="mb-1 text-sm text-gray-600">
          You are about to archive{' '}
          <span className="font-medium text-gray-900">"{destination.name}"</span>.
        </p>
        <p className="mb-6 text-sm text-gray-500">
          The destination will be hidden from all public listings.
          The record is preserved and can be re-activated later.
        </p>

        {destination.isFeatured && (
          <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3">
            <p className="text-sm text-amber-800">
              ⚠️ This destination is currently <Badge variant="featured">Featured</Badge>.
              Archiving it will remove it from featured listings.
            </p>
          </div>
        )}

        <div className="flex gap-3">
          <button
            id="archive-confirm-btn"
            onClick={onConfirm}
            disabled={isLoading}
            className="flex-1 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-red-700 disabled:opacity-50"
          >
            {isLoading ? 'Archiving…' : 'Archive destination'}
          </button>
          <button
            id="archive-cancel-btn"
            onClick={onCancel}
            disabled={isLoading}
            className="flex-1 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
