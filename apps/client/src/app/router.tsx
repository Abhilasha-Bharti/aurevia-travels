import { lazy, Suspense, useEffect, useRef } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { RootLayout } from '@/components/layouts/RootLayout';
import { AuthLayout } from '@/components/layouts/AuthLayout';
import { PageLoader } from '@/components/ui/LoadingState';
import { ClientPublicAuthRoute } from '@/app/RouteGuards';
import { clearAuth, initAuth } from '@/features/auth/store/authSlice';
import type { AppDispatch } from '@/store';

// ── Route-Level Code Splitting ──────────────────────────────────────
const HomePage = lazy(() =>
  import('@/features/home/pages/HomePage').then((m) => ({ default: m.HomePage })),
);
const DestinationsPage = lazy(() =>
  import('@/features/destinations/pages/DestinationsPage').then((m) => ({
    default: m.DestinationsPage,
  })),
);
const DestinationDetailPage = lazy(() =>
  import('@/features/destinations/pages/DestinationDetailPage').then((m) => ({
    default: m.DestinationDetailPage,
  })),
);
const BuildMyTripPage = lazy(() =>
  import('@/features/trip-planning/pages/BuildMyTripPage').then((m) => ({
    default: m.BuildMyTripPage,
  })),
);
const LoginPage = lazy(() =>
  import('@/features/auth/pages/LoginPage').then((m) => ({ default: m.LoginPage })),
);
const RegisterPage = lazy(() =>
  import('@/features/auth/pages/RegisterPage').then((m) => ({ default: m.RegisterPage })),
);
const ForgotPasswordPage = lazy(() =>
  import('@/features/auth/pages/ForgotPasswordPage').then((m) => ({
    default: m.ForgotPasswordPage,
  })),
);
const ResetPasswordPage = lazy(() =>
  import('@/features/auth/pages/ResetPasswordPage').then((m) => ({
    default: m.ResetPasswordPage,
  })),
);

function LazyRoute({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<PageLoader />}>{children}</Suspense>;
}

/**
 * Application router.
 *
 * Structure:
 * - /auth/*    → AuthLayout (no nav, centered forms)
 * - /*         → RootLayout (nav, footer, main content)
 */
export function AppRouter() {
  const dispatch = useDispatch<AppDispatch>();
  const initializedRef = useRef(false);

  useEffect(() => {
    if (!initializedRef.current) {
      initializedRef.current = true;
      dispatch(initAuth());
    }

    const handleUnauthorized = () => {
      dispatch(clearAuth());
    };

    window.addEventListener('auth:unauthorized', handleUnauthorized);
    return () => {
      window.removeEventListener('auth:unauthorized', handleUnauthorized);
    };
  }, [dispatch]);

  return (
    <BrowserRouter>
      <Routes>
        {/* Auth routes (guest-only; redirects authenticated sessions once initialized) */}
        <Route element={<ClientPublicAuthRoute />}>
          <Route element={<AuthLayout />}>
            <Route
              path="/auth/login"
              element={
                <LazyRoute>
                  <LoginPage />
                </LazyRoute>
              }
            />
            <Route
              path="/auth/register"
              element={
                <LazyRoute>
                  <RegisterPage />
                </LazyRoute>
              }
            />
            <Route
              path="/auth/forgot-password"
              element={
                <LazyRoute>
                  <ForgotPasswordPage />
                </LazyRoute>
              }
            />
          </Route>
        </Route>

        {/* Password reset route renders under AuthLayout so reset links stay accessible */}
        <Route element={<AuthLayout />}>
          <Route
            path="/auth/reset-password"
            element={
              <LazyRoute>
                <ResetPasswordPage />
              </LazyRoute>
            }
          />
        </Route>

        {/* Main application routes */}
        <Route element={<RootLayout />}>
          <Route
            path="/destinations"
            element={
              <LazyRoute>
                <DestinationsPage />
              </LazyRoute>
            }
          />
          <Route
            path="/destinations/:slug"
            element={
              <LazyRoute>
                <DestinationDetailPage />
              </LazyRoute>
            }
          />
          <Route
            path="/build-my-trip"
            element={
              <LazyRoute>
                <BuildMyTripPage />
              </LazyRoute>
            }
          />
          <Route
            path="/"
            element={
              <LazyRoute>
                <HomePage />
              </LazyRoute>
            }
          />
        </Route>

        {/* Catch-all redirect */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
