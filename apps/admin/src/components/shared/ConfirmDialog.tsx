import { useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, X } from 'lucide-react';
import { Button } from '@/components/ui';
import { useModalAccessibility } from './useModalAccessibility';

export interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  description: ReactNode;
  secondaryDescription?: ReactNode;
  warningBanner?: ReactNode;
  confirmLabel: string;
  confirmLoadingLabel?: string;
  cancelLabel?: string;
  confirmVariant?: 'destructive' | 'primary';
  isLoading?: boolean;
  confirmButtonId?: string;
  cancelButtonId?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Accessible confirmation modal with portal background isolation,
 * Tab/Shift+Tab focus containment, Escape dismissal, and trigger focus restoration.
 */
export function ConfirmDialog({
  isOpen,
  title,
  description,
  secondaryDescription,
  warningBanner,
  confirmLabel,
  confirmLoadingLabel,
  cancelLabel = 'Cancel',
  confirmVariant = 'destructive',
  isLoading = false,
  confirmButtonId,
  cancelButtonId,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const titleId = useId();
  const descriptionId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const cancelBtnRef = useRef<HTMLButtonElement>(null);

  useModalAccessibility({
    isOpen,
    dialogRef,
    initialFocusRef: cancelBtnRef,
    canDismiss: !isLoading,
    onClose: onCancel,
  });

  if (!isOpen) return null;

  const modalContent = (
    <div
      className="fixed inset-0 z-modal flex items-center justify-center bg-primary-900/60 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isLoading) {
          onCancel();
        }
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        tabIndex={-1}
        className="w-full max-w-md rounded-xl border border-ivory-border bg-white p-6 shadow-lg outline-none"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700 ring-1 ring-amber-200">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isLoading}
            aria-label="Close confirmation dialog"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <h2
          id={titleId}
          className="mt-4 font-display text-lg font-semibold text-slate-900"
        >
          {title}
        </h2>

        <div id={descriptionId} className="mt-2 space-y-2 text-sm text-slate-600">
          <div>{description}</div>
          {secondaryDescription && (
            <p className="text-xs leading-relaxed text-slate-500">{secondaryDescription}</p>
          )}
        </div>

        {warningBanner && <div className="mt-4">{warningBanner}</div>}

        <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <Button
            ref={cancelBtnRef}
            id={cancelButtonId}
            variant="outline"
            size="lg"
            onClick={onCancel}
            disabled={isLoading}
            className="sm:w-auto"
          >
            {cancelLabel}
          </Button>
          <Button
            id={confirmButtonId}
            variant={confirmVariant}
            size="lg"
            isLoading={isLoading}
            loadingText={confirmLoadingLabel}
            onClick={onConfirm}
            className="sm:w-auto"
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined'
    ? createPortal(modalContent, document.body)
    : modalContent;
}
