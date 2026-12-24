import type { IHotel } from '@aurevia/shared-types';
import { ConfirmDialog } from '@/components/shared';

interface DeleteConfirmModalProps {
  hotel: IHotel;
  isOpen: boolean;
  isLoading: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Confirmation modal for archiving a hotel.
 * Labels the action as "Archive" (not "Delete") to make the soft-delete behavior clear.
 */
export function DeleteConfirmModal({
  hotel,
  isOpen,
  isLoading,
  onConfirm,
  onCancel,
}: DeleteConfirmModalProps) {
  return (
    <ConfirmDialog
      isOpen={isOpen}
      isLoading={isLoading}
      title="Archive hotel?"
      description={
        <p>
          You are about to archive{' '}
          <span className="font-semibold text-slate-900">&ldquo;{hotel.name}&rdquo;</span>.
        </p>
      }
      secondaryDescription="The hotel will be hidden from all public listings. Existing records are preserved for referential integrity and can be re-activated later."
      confirmLabel="Archive hotel"
      confirmLoadingLabel="Archiving…"
      confirmButtonId="archive-confirm-btn"
      cancelButtonId="archive-cancel-btn"
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
}
