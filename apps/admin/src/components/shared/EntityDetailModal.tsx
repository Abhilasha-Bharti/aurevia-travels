import { useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { Button } from '@/components/ui';
import { useModalAccessibility } from './useModalAccessibility';

export interface EntityDetailModalProps {
  isOpen: boolean;
  title: string;
  subtitle?: string;
  badge?: ReactNode;
  children: ReactNode;
  footerActions?: ReactNode;
  onClose: () => void;
}

/**
 * Accessible read-only detail inspection modal with portal background isolation,
 * Tab/Shift+Tab focus containment, Escape handling, and focus restoration.
 */
export function EntityDetailModal({
  isOpen,
  title,
  subtitle,
  badge,
  children,
  footerActions,
  onClose,
}: EntityDetailModalProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useModalAccessibility({
    isOpen,
    dialogRef,
    initialFocusRef: closeBtnRef,
    canDismiss: true,
    onClose,
  });

  if (!isOpen) return null;

  const modalContent = (
    <div
      className="fixed inset-0 z-modal flex items-center justify-center bg-primary-900/60 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-ivory-border bg-white shadow-lg outline-none"
      >
        <div className="flex items-start justify-between gap-4 border-b border-ivory-border bg-ivory/60 px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2
                id={titleId}
                className="font-display text-lg font-semibold text-slate-900"
              >
                {title}
              </h2>
              {badge}
            </div>
            {subtitle && (
              <p className="mt-0.5 truncate font-mono text-xs text-slate-600">{subtitle}</p>
            )}
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close details dialog"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-ivory-border bg-ivory/60 px-5 py-3.5 sm:px-6">
          {footerActions}
          <Button variant="outline" size="md" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined'
    ? createPortal(modalContent, document.body)
    : modalContent;
}
