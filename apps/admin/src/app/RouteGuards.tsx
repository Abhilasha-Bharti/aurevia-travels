import type { ReactNode } from 'react';
import { Navigate, Outlet, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { RefreshCw, ShieldAlert } from 'lucide-react';
import { INTERNAL_ROLES, type PermissionType } from '@aurevia/shared-types';
import type { AppDispatch, RootState } from '@/store';
import { hasPermission } from '@/lib/permissions';
import { UnauthorizedPage } from '@/features/auth/pages/UnauthorizedPage';
import { Badge, Button, Card, CardContent } from '@/components/ui';
import {
  clearAuth,
  retryAuthVerification,
  selectAuthStatus,
} from '@/features/auth/store/authSlice';

/**
 * Full-screen loading state shown while initial session restoration completes.
 */
export function FullScreenLoader() {
  return (
    <div
      className="flex min-h-screen flex-col items-center justify-center gap-3 bg-primary px-4 text-white"
      role="status"
      aria-label="Restoring workspace session"
    >
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-accent border-t-transparent" />
      <p className="text-xs font-medium uppercase tracking-widest text-slate-300">
        Verifying session…
      </p>
    </div>
  );
}

/**
 * Route-level content loader rendered inside the AdminShell outlet.
 */
export function ContentLoader() {
  return (
    <div
      className="flex h-64 items-center justify-center"
      role="status"
      aria-label="Loading module"
    >
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-accent border-t-transparent" />
    </div>
  );
}

function AdminSessionRecoveryScreen() {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const isInitializing = useSelector((state: RootState) => Boolean(state.auth.isInitializing));

  const handleRetry = () => {
    if (isInitializing) return;
    dispatch(retryAuthVerification());
  };

  const handleManualSignIn = () => {
    if (isInitializing) return;
    dispatch(clearAuth());
    navigate('/login', { replace: true });
  };

  return (
    <div
      className="flex min-h-screen items-center justify-center bg-ivory px-4 py-12 sm:px-6"
      role="region"
      aria-label="Admin session verification recovery"
    >
      <Card elevation="md" className="w-full max-w-md overflow-hidden">
        <div className="h-1.5 w-full bg-gradient-to-r from-primary via-accent to-primary" />
        <CardContent className="p-6 text-center sm:p-8">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-700 ring-1 ring-amber-200">
            <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          </div>

          <Badge variant="warning" className="mb-3">
            Recovery Mode
          </Badge>

          <h1 className="font-heading text-2xl font-semibold text-slate-900">
            Session Verification Paused
          </h1>

          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            We are temporarily unable to verify your session. Your protected account area remains
            locked until verification succeeds.
          </p>

          <div className="mt-6 flex flex-col gap-3">
            <Button
              type="button"
              variant="primary"
              fullWidth
              isLoading={isInitializing}
              loadingText="Verifying Session..."
              leftIcon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
              onClick={handleRetry}
              disabled={isInitializing}
            >
              Retry Verification
            </Button>

            <Button
              type="button"
              variant="outline"
              fullWidth
              onClick={handleManualSignIn}
              disabled={isInitializing}
            >
              Sign In Manually
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

/**
 * Route protection wrapper ensuring authenticated internal staff access.
 */
export function ProtectedRoute() {
  const auth = useSelector((state: RootState) => state.auth);
  const status = selectAuthStatus(auth);

  if (status === 'initializing') return <FullScreenLoader />;
  if (status === 'recovery_error') return <AdminSessionRecoveryScreen />;
  if (
    status !== 'authenticated' ||
    !auth.isAuthenticated ||
    !auth.user ||
    !(INTERNAL_ROLES as readonly string[]).includes(auth.user.role)
  ) {
    return <Navigate to="/login" replace />;
  }
  return <Outlet />;
}

/**
 * Public route wrapper (redirects to /dashboard if already signed in).
 */
export function PublicRoute() {
  const auth = useSelector((state: RootState) => state.auth);
  const status = selectAuthStatus(auth);

  if (status === 'initializing') return <FullScreenLoader />;
  if (status === 'authenticated' && auth.isAuthenticated) return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}

/**
 * Fine-grained frontend permission guard for direct URL protection inside AdminShell.
 * Note: Backend routes remain authoritative via authenticate + requireInternalRole + authorize.
 */
export function PermissionRoute({
  requiredPermission,
  children,
}: {
  requiredPermission?: PermissionType;
  children?: ReactNode;
}) {
  const auth = useSelector((state: RootState) => state.auth);
  const status = selectAuthStatus(auth);

  if (status === 'initializing') return <ContentLoader />;
  if (status === 'recovery_error') return <AdminSessionRecoveryScreen />;
  if (status !== 'authenticated' || !auth.isAuthenticated || !auth.user) {
    return <Navigate to="/login" replace />;
  }
  if (!hasPermission(auth.user, requiredPermission)) {
    return <UnauthorizedPage requiredPermission={requiredPermission} />;
  }

  return children ? <>{children}</> : <Outlet />;
}
