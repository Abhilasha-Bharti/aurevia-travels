import { useEffect, useRef, type RefObject } from 'react';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

interface SiblingRestoreEntry {
  element: HTMLElement & { inert?: boolean };
  prevInert: boolean;
  prevAriaHidden: string | null;
}

export interface UseModalAccessibilityOptions {
  isOpen: boolean;
  dialogRef: RefObject<HTMLElement | null>;
  initialFocusRef?: RefObject<HTMLElement | null>;
  canDismiss?: boolean;
  onClose: () => void;
}

/**
 * Manages WAI-ARIA modal keyboard accessibility:
 * - Captures trigger focus on open and restores strictly on close/unmount
 * - Traps Tab and Shift+Tab inside the dialog container
 * - Marks background body siblings inert/aria-hidden without inerting the portal itself
 * - Keeps latest onClose/canDismiss in refs so parent re-renders never steal focus
 */
export function useModalAccessibility({
  isOpen,
  dialogRef,
  initialFocusRef,
  canDismiss = true,
  onClose,
}: UseModalAccessibilityOptions) {
  const onCloseRef = useRef(onClose);
  const canDismissRef = useRef(canDismiss);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    onCloseRef.current = onClose;
    canDismissRef.current = canDismiss;
  }, [onClose, canDismiss]);

  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    // Isolate background DOM outside this modal's top-level body ancestor
    const restorations: SiblingRestoreEntry[] = [];
    const dialogNode = dialogRef.current;
    if (typeof document !== 'undefined' && dialogNode) {
      const bodyChildren = Array.from(document.body.children);
      for (const child of bodyChildren) {
        if (!(child instanceof HTMLElement)) continue;
        if (child === dialogNode || child.contains(dialogNode)) continue;

        const inertEl = child as HTMLElement & { inert?: boolean };
        restorations.push({
          element: inertEl,
          prevInert: Boolean(inertEl.inert),
          prevAriaHidden: child.getAttribute('aria-hidden'),
        });
        inertEl.inert = true;
        child.setAttribute('aria-hidden', 'true');
      }
    }

    const initialTarget = initialFocusRef?.current;
    if (
      initialTarget &&
      !initialTarget.hasAttribute('disabled') &&
      initialTarget.getAttribute('aria-hidden') !== 'true'
    ) {
      initialTarget.focus();
    } else {
      dialogRef.current?.focus();
    }

    function getFocusableElements(): HTMLElement[] {
      const root = dialogRef.current;
      if (!root) return [];
      return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
        (el) => !el.hasAttribute('disabled') && el.getAttribute('aria-hidden') !== 'true',
      );
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        if (canDismissRef.current) {
          event.preventDefault();
          onCloseRef.current();
        }
        return;
      }

      if (event.key !== 'Tab') return;

      const root = dialogRef.current;
      if (!root) return;

      const focusable = getFocusableElements();
      if (focusable.length === 0) {
        event.preventDefault();
        root.focus();
        return;
      }

      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;
      const activeEl = document.activeElement as HTMLElement | null;

      if (!activeEl || !root.contains(activeEl)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
        return;
      }

      if (event.shiftKey) {
        if (activeEl === first || activeEl === root) {
          event.preventDefault();
          last.focus();
        }
      } else if (activeEl === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);

      for (let i = restorations.length - 1; i >= 0; i -= 1) {
        const entry = restorations[i]!;
        entry.element.inert = entry.prevInert;
        if (entry.prevAriaHidden === null) {
          entry.element.removeAttribute('aria-hidden');
        } else {
          entry.element.setAttribute('aria-hidden', entry.prevAriaHidden);
        }
      }

      const prevEl = previousFocusRef.current;
      if (prevEl && prevEl.isConnected) {
        prevEl.focus();
      }
    };
  }, [isOpen, dialogRef, initialFocusRef]);
}
