import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Loader2, RefreshCw, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import {
  clearAuth,
  retryAuthVerification,
  selectAuthStatus,
} from '@/features/auth/store/authSlice';
import type { AppDispatch, RootState } from '@/store';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

/**
 * Non-dismissible recovery modal aligned with AdminSessionRecoveryScreen UI tokens and semantics.
 * Renders through a document.body portal outside #root, isolates #root with inert/aria-hidden,
 * locks background scrolling, and traps keyboard focus until verification succeeds or the user
 * chooses Sign In Manually.
 */
export function SessionRecoveryBanner() {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const auth = useSelector((state: RootState) => state.auth);
  const status = selectAuthStatus(auth);
  const isRecovering = status === 'recovery_error';
  const isRetrying = Boolean(auth.isRetrying || (isRecovering && auth.isInitializing));

  const dialogRef = useRef<HTMLDivElement>(null);
  const retryButtonRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const skipFocusRestoreRef = useRef(false);
  const wasRetryingRef = useRef(false);

  useEffect(() => {
    if (!isRecovering || typeof document === 'undefined') return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    skipFocusRestoreRef.current = false;

    const appRoot = document.getElementById('root') as (HTMLElement & { inert?: boolean }) | null;
    let isolatedRoot = false;
    let prevRootInert = false;
    let prevRootAriaHidden: string | null = null;

    if (appRoot && !appRoot.contains(dialogRef.current)) {
      prevRootInert = Boolean(appRoot.inert);
      prevRootAriaHidden = appRoot.getAttribute('aria-hidden');
      appRoot.inert = true;
      appRoot.setAttribute('aria-hidden', 'true');
      isolatedRoot = true;
    }

    const docEl = document.documentElement;
    const body = document.body;
    const prevDocOverflow = docEl.style.overflow;
    const prevBodyOverflow = body.style.overflow;
    const prevBodyPaddingRight = body.style.paddingRight;
    const scrollbarWidth =
      typeof window !== 'undefined' ? Math.max(0, window.innerWidth - docEl.clientWidth) : 0;

    docEl.style.overflow = 'hidden';
    body.style.overflow = 'hidden';
    if (scrollbarWidth > 0) {
      body.style.paddingRight = `${scrollbarWidth}px`;
    }

    if (retryButtonRef.current && !retryButtonRef.current.hasAttribute('disabled')) {
      retryButtonRef.current.focus();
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
        event.preventDefault();
        event.stopPropagation();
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

    document.addEventListener('keydown', handleKeyDown, true);

    return () => {
      document.removeEventListener('keydown', handleKeyDown, true);

      docEl.style.overflow = prevDocOverflow;
      body.style.overflow = prevBodyOverflow;
      body.style.paddingRight = prevBodyPaddingRight;

      if (isolatedRoot && appRoot) {
        appRoot.inert = prevRootInert;
        if (prevRootAriaHidden === null) {
          appRoot.removeAttribute('aria-hidden');
        } else {
          appRoot.setAttribute('aria-hidden', prevRootAriaHidden);
        }
      }

      if (!skipFocusRestoreRef.current) {
        const prevEl = previousFocusRef.current;
        if (
          prevEl &&
          prevEl.isConnected &&
          prevEl !== document.body &&
          prevEl !== document.documentElement &&
          !prevEl.closest('[inert]')
        ) {
          prevEl.focus();
        } else {
          const mainEl = document.querySelector<HTMLElement>('main[tabindex="-1"]');
          mainEl?.focus();
        }
      }
    };
  }, [isRecovering]);

  useEffect(() => {
    if (!isRecovering) {
      wasRetryingRef.current = false;
      return;
    }

    if (isRetrying) {
      wasRetryingRef.current = true;
      const root = dialogRef.current;
      if (root && (!document.activeElement || !root.contains(document.activeElement))) {
        root.focus();
      }
    } else if (wasRetryingRef.current) {
      wasRetryingRef.current = false;
      if (retryButtonRef.current && !retryButtonRef.current.hasAttribute('disabled')) {
        retryButtonRef.current.focus();
      }
    }
  }, [isRecovering, isRetrying]);

  if (!isRecovering) {
    return null;
  }

  const handleRetry = () => {
    if (isRetrying) return;
    dispatch(retryAuthVerification());
  };

  const handleManualSignIn = () => {
    if (isRetrying) return;
    skipFocusRestoreRef.current = true;
    dispatch(clearAuth());
    navigate('/auth/login', { replace: true });
  };

  const modalContent = (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-[#0B2345]/60 px-4 py-12 backdrop-blur-sm sm:px-6"
      data-testid="session-recovery-backdrop"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="session-recovery-title"
        aria-describedby="session-recovery-description"
        tabIndex={-1}
        className="max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-xl border border-[#E6E2D8] bg-white text-slate-900 shadow-[0_4px_12px_-2px_rgb(11_35_69/0.08),0_2px_4px_-2px_rgb(11_35_69/0.04)] focus:outline-none"
      >
        <div className="h-1.5 w-full bg-gradient-to-r from-[#0B2345] via-[#D4AF37] to-[#0B2345]" />
        <div className="p-6 text-center sm:p-8">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-700 ring-1 ring-amber-200">
            <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          </div>

          <span className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-medium leading-4 text-amber-900">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-600" aria-hidden="true" />
            <span>Recovery Mode</span>
          </span>

          <h1
            id="session-recovery-title"
            className="font-heading text-2xl font-semibold text-slate-900"
          >
            Session Verification Paused
          </h1>

          <p
            id="session-recovery-description"
            className="mt-3 text-sm leading-relaxed text-slate-600"
          >
            We are temporarily unable to verify your session. Your protected account area remains
            locked until verification succeeds.
          </p>

          <div className="mt-6 flex flex-col gap-3">
            <Button
              ref={retryButtonRef}
              type="button"
              variant="default"
              onClick={handleRetry}
              disabled={isRetrying}
              aria-busy={isRetrying || undefined}
              className="min-h-[40px] w-full gap-2 rounded-lg bg-[#0B2345] px-4 py-2 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#123760] active:bg-[#081831] focus-visible:ring-[#0B2345] focus-visible:ring-offset-white disabled:cursor-not-allowed disabled:opacity-55"
            >
              {isRetrying ? (
                <Loader2
                  className="h-4 w-4 shrink-0 animate-spin motion-reduce:animate-none"
                  aria-hidden="true"
                />
              ) : (
                <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>{isRetrying ? 'Verifying Session...' : 'Retry Verification'}</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={handleManualSignIn}
              disabled={isRetrying}
              className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 shadow-2xs transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:ring-[#0B2345] focus-visible:ring-offset-white disabled:cursor-not-allowed disabled:opacity-55"
            >
              Sign In Manually
            </Button>
          </div>
        </div>
      </div>
    </div>
  );

  if (typeof document !== 'undefined' && document.body) {
    return createPortal(modalContent, document.body);
  }

  return modalContent;
}
