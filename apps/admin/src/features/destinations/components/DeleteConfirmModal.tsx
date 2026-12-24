import type { IDestination } from '@aurevia/shared-types';
import { Alert } from '@/components/ui';
import { ConfirmDialog, FeaturedBadge } from '@/components/shared';

interface DeleteConfirmModalProps {
  destination: IDestination;
  isOpen: boolean;
  isLoading: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Confirmation modal for archiving a destination.
 * Labels the action as "Archive" (not "Delete") to make the soft-delete behavior clear.
 */
export function DeleteConfirmModal({
  destination,
  isOpen,
  isLoading,
  onConfirm,
  onCancel,
}: DeleteConfirmModalProps) {
  return (
    <ConfirmDialog
      isOpen={isOpen}
      isLoading={isLoading}
      title="Archive destination?"
      description={
        <p>
          You are about to archive{' '}
          <span className="font-semibold text-slate-900">&ldquo;{destination.name}&rdquo;</span>.
        </p>
      }
      secondaryDescription="The destination will be hidden from all public listings. Existing records are preserved for referential integrity and can be re-activated later."
      warningBanner={
        destination.isFeatured ? (
          <Alert variant="warning">
            <div className="flex flex-wrap items-center gap-1.5">
              <span>This destination is currently</span>
              <FeaturedBadge />
              <span>and will be removed from featured showcases.</span>
            </div>
          </Alert>
        ) : undefined
      }
      confirmLabel="Archive destination"
      confirmLoadingLabel="Archiving…"
      confirmButtonId="archive-confirm-btn"
      cancelButtonId="archive-cancel-btn"
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
}
