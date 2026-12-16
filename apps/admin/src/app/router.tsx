import { lazy, Suspense, useEffect, useRef } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { AdminShell } from '../layouts/AdminShell';
import { initAuth, clearAuth } from '../features/auth/store/authSlice';
import { INTERNAL_ROLES } from '@aurevia/shared-types';
import type { AppDispatch, RootState } from '@/store';

// ── Route-Level Code Splitting ──────────────────────────────────────
const LoginPage = lazy(() =>
  import('../features/auth/pages/LoginPage').then((m) => ({ default: m.LoginPage })),
);
const ForgotPasswordPage = lazy(() =>
  import('../features/auth/pages/ForgotPasswordPage').then((m) => ({
    default: m.ForgotPasswordPage,
  })),
);
const ResetPasswordPage = lazy(() =>
  import('../features/auth/pages/ResetPasswordPage').then((m) => ({
    default: m.ResetPasswordPage,
  })),
);
const DashboardPage = lazy(() =>
  import('../features/dashboard/pages/DashboardPage').then((m) => ({
    default: m.DashboardPage,
  })),
);
const InquiryListPage = lazy(() =>
  import('../features/inquiries/pages/InquiryListPage').then((m) => ({
    default: m.InquiryListPage,
  })),
);
const DestinationListPage = lazy(() =>
  import('../features/destinations/pages/DestinationListPage').then((m) => ({
    default: m.DestinationListPage,
  })),
);
const DestinationFormPage = lazy(() =>
  import('../features/destinations/pages/DestinationFormPage').then((m) => ({
    default: m.DestinationFormPage,
  })),
);
const PlaceListPage = lazy(() =>
  import('../features/places/pages/PlaceListPage').then((m) => ({
    default: m.PlaceListPage,
  })),
);
const PlaceFormPage = lazy(() =>
  import('../features/places/pages/PlaceFormPage').then((m) => ({
    default: m.PlaceFormPage,
  })),
);
const HotelListPage = lazy(() =>
  import('../features/hotels/pages/HotelListPage').then((m) => ({
    default: m.HotelListPage,
  })),
);
const HotelFormPage = lazy(() =>
  import('../features/hotels/pages/HotelFormPage').then((m) => ({
    default: m.HotelFormPage,
  })),
);
const EmployeesPage = lazy(() =>
  import('../features/employees/pages/EmployeesPage').then((m) => ({
    default: m.EmployeesPage,
  })),
);
const RolesPage = lazy(() =>
  import('../features/employees/pages/RolesPage').then((m) => ({
    default: m.RolesPage,
  })),
);

/**
 * Loading state before auth initialization completes or for full-screen transitions
 */
function FullScreenLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-900">
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#D4AF37] border-t-transparent" />
    </div>
  );
}

/**
 * Loading state for content areas inside the admin shell
 */
function ContentLoader() {
  return (
    <div className="flex h-64 items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#D4AF37] border-t-transparent" />
    </div>
  );
}

function LazyPublicRoute({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<FullScreenLoader />}>{children}</Suspense>;
}

function LazyAdminRoute({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<ContentLoader />}>{children}</Suspense>;
}

/**
 * Route protection wrapper
 */
function ProtectedRoute() {
  const { isAuthenticated, isInitialized, user } = useSelector((state: RootState) => state.auth);

  if (!isInitialized) return <FullScreenLoader />;
  if (!isAuthenticated || !user || !(INTERNAL_ROLES as readonly string[]).includes(user.role)) {
    return <Navigate to="/login" replace />;
  }
  return <Outlet />;
}

/**
 * Public route wrapper (redirects to /dashboard if already logged in)
 */
function PublicRoute() {
  const { isAuthenticated, isInitialized } = useSelector((state: RootState) => state.auth);

  if (!isInitialized) return <FullScreenLoader />;
  if (isAuthenticated) return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}

/**
 * Aurevia Admin — Application Router
 */
export function AppRouter() {
  const dispatch = useDispatch<AppDispatch>();
  const initialized = useRef(false);

  useEffect(() => {
    // Single initialization on mount
    if (!initialized.current) {
      initialized.current = true;
      dispatch(initAuth());
    }

    // Handle global unauthorized events from api-client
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
        {/* Public Routes */}
        <Route element={<PublicRoute />}>
          <Route
            path="/login"
            element={
              <LazyPublicRoute>
                <LoginPage />
              </LazyPublicRoute>
            }
          />
          <Route
            path="/forgot-password"
            element={
              <LazyPublicRoute>
                <ForgotPasswordPage />
              </LazyPublicRoute>
            }
          />
          <Route
            path="/reset-password"
            element={
              <LazyPublicRoute>
                <ResetPasswordPage />
              </LazyPublicRoute>
            }
          />
        </Route>

        {/* Protected Admin Routes (Shell) */}
        <Route element={<ProtectedRoute />}>
          <Route element={<AdminShell />}>
            {/* Dashboard */}
            <Route
              path="/dashboard"
              element={
                <LazyAdminRoute>
                  <DashboardPage />
                </LazyAdminRoute>
              }
            />

            {/* Customer Inquiries */}
            <Route
              path="/inquiries"
              element={
                <LazyAdminRoute>
                  <InquiryListPage />
                </LazyAdminRoute>
              }
            />

            {/* Destinations */}
            <Route
              path="/destinations"
              element={
                <LazyAdminRoute>
                  <DestinationListPage />
                </LazyAdminRoute>
              }
            />
            <Route
              path="/destinations/new"
              element={
                <LazyAdminRoute>
                  <DestinationFormPage />
                </LazyAdminRoute>
              }
            />
            <Route
              path="/destinations/:id/edit"
              element={
                <LazyAdminRoute>
                  <DestinationFormPage />
                </LazyAdminRoute>
              }
            />

            {/* Places */}
            <Route
              path="/places"
              element={
                <LazyAdminRoute>
                  <PlaceListPage />
                </LazyAdminRoute>
              }
            />
            <Route
              path="/places/new"
              element={
                <LazyAdminRoute>
                  <PlaceFormPage />
                </LazyAdminRoute>
              }
            />
            <Route
              path="/places/:id/edit"
              element={
                <LazyAdminRoute>
                  <PlaceFormPage />
                </LazyAdminRoute>
              }
            />

            {/* Hotels */}
            <Route
              path="/hotels"
              element={
                <LazyAdminRoute>
                  <HotelListPage />
                </LazyAdminRoute>
              }
            />
            <Route
              path="/hotels/new"
              element={
                <LazyAdminRoute>
                  <HotelFormPage />
                </LazyAdminRoute>
              }
            />
            <Route
              path="/hotels/:id/edit"
              element={
                <LazyAdminRoute>
                  <HotelFormPage />
                </LazyAdminRoute>
              }
            />

            {/* Employees & Roles */}
            <Route
              path="/employees"
              element={
                <LazyAdminRoute>
                  <EmployeesPage />
                </LazyAdminRoute>
              }
            />
            <Route
              path="/roles"
              element={
                <LazyAdminRoute>
                  <RolesPage />
                </LazyAdminRoute>
              }
            />

            {/* Default redirect */}
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Route>
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
