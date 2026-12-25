import { Navigate, Outlet, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { RefreshCw, ShieldAlert } from 'lucide-react';
import type { AppDispatch, RootState } from '@/store';
import { PageLoader } from '@/components/ui/LoadingState';
import { Button } from '@/components/ui/Button';
import {
  clearAuth,
  retryAuthVerification,
  selectAuthStatus,
} from '@/features/auth/store/authSlice';

function ClientSessionRecoveryScreen() {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const isRetrying = useSelector((state: RootState) =>
    Boolean(state.auth.isRetrying || state.auth.isInitializing),
  );

  const handleRetry = () => {
    if (isRetrying) return;
    dispatch(retryAuthVerification());
  };

  const handleManualSignIn = () => {
    if (isRetrying) return;
    dispatch(clearAuth());
    navigate('/auth/login', { replace: true });
  };

  return (
    <div
      className="flex min-h-[70vh] items-center justify-center bg-[#F8F7F3] px-4 py-12 sm:px-6"
      role="region"
      aria-label="Session verification recovery"
    >
      <div className="w-full max-w-md rounded-xl border border-[#0B2345]/15 bg-white p-6 text-center shadow-lg sm:p-8">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-700 ring-1 ring-amber-200">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </div>

        <h1 className="font-heading text-2xl font-semibold text-[#0B2345]">
          Session Verification Paused
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-slate-600">
          We are temporarily unable to verify your session. Your protected account area remains
          locked until verification succeeds.
        </p>

        <div className="mt-6 flex flex-col gap-3">
          <Button
            type="button"
            variant="default"
            onClick={handleRetry}
            disabled={isRetrying}
            className="w-full bg-[#0B2345] text-white hover:bg-[#0B2345]/90"
          >
            <RefreshCw
              className={`mr-2 h-4 w-4 ${isRetrying ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            {isRetrying ? 'Verifying Session...' : 'Retry Verification'}
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={handleManualSignIn}
            disabled={isRetrying}
            className="w-full border-[#0B2345]/20 text-[#0B2345]"
          >
            Sign In Manually
          </Button>
        </div>
      </div>
    </div>
  );
}

/**
 * Protects authenticated customer routes without premature redirects while
 * startup session restoration (`initAuth`) is running, and surfaces a fail-closed
 * recovery screen instead of silently logging out on transient verification failures.
 */
export function ClientProtectedRoute() {
  const auth = useSelector((state: RootState) => state.auth);
  const status = selectAuthStatus(auth);

  if (status === 'initializing' && !auth.isInitialized && !auth.isRetrying) {
    return <PageLoader />;
  }

  if (status === 'recovery_error' || auth.isRetrying) {
    return <ClientSessionRecoveryScreen />;
  }

  if (status !== 'authenticated' || !auth.isAuthenticated || !auth.user) {
    return <Navigate to="/auth/login" replace />;
  }

  return <Outlet />;
}

/**
 * Wraps guest-only auth routes (`/auth/login`, `/auth/register`) so signed-in users
 * redirect cleanly to the home page once session initialization settles.
 */
export function ClientPublicAuthRoute() {
  const auth = useSelector((state: RootState) => state.auth);
  const status = selectAuthStatus(auth);

  if (status === 'initializing' && !auth.isInitialized && !auth.isRetrying) {
    return <PageLoader />;
  }

  if (status === 'authenticated' && auth.isAuthenticated && auth.user) {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}
