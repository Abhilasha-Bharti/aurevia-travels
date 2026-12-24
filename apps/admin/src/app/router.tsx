import { lazy, Suspense, useEffect, useRef, type ReactNode } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { Permission } from '@aurevia/shared-types';
import { AdminShell } from '../layouts/AdminShell';
import { UnauthorizedPage } from '../features/auth/pages/UnauthorizedPage';
import { initAuth, clearAuth } from '../features/auth/store/authSlice';
import type { AppDispatch } from '@/store';
import {
  ContentLoader,
  FullScreenLoader,
  PermissionRoute,
  ProtectedRoute,
  PublicRoute,
} from './RouteGuards';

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
const RoomListPage = lazy(() =>
  import('../features/hotels/pages/RoomListPage').then((m) => ({
    default: m.RoomListPage,
  })),
);
const EmployeesPage = lazy(() =>
  import('../features/employees/pages/EmployeesPage').then((m) => ({
    default: m.EmployeesPage,
  })),
);
const RolesPage = lazy(() =>
  import('../features/employees/pages/RolesPage').then((m) => ({ default: m.RolesPage })),
);
const ChangePasswordPage = lazy(() =>
  import('../features/auth/pages/ChangePasswordPage').then((m) => ({
    default: m.ChangePasswordPage,
  })),
);

function LazyPublicRoute({ children }: { children: ReactNode }) {
  return <Suspense fallback={<FullScreenLoader />}>{children}</Suspense>;
}

function LazyAdminRoute({ children }: { children: ReactNode }) {
  return <Suspense fallback={<ContentLoader />}>{children}</Suspense>;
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
            {/* Account Security (All authenticated internal staff) */}
            <Route
              path="/account/change-password"
              element={
                <LazyAdminRoute>
                  <ChangePasswordPage />
                </LazyAdminRoute>
              }
            />

            {/* Dashboard */}
            <Route element={<PermissionRoute requiredPermission={Permission.DASHBOARD_READ} />}>
              <Route
                path="/dashboard"
                element={
                  <LazyAdminRoute>
                    <DashboardPage />
                  </LazyAdminRoute>
                }
              />
            </Route>

            {/* Customer Inquiries */}
            <Route element={<PermissionRoute requiredPermission={Permission.LEADS_READ} />}>
              <Route
                path="/inquiries"
                element={
                  <LazyAdminRoute>
                    <InquiryListPage />
                  </LazyAdminRoute>
                }
              />
            </Route>

            {/* Destinations */}
            <Route element={<PermissionRoute requiredPermission={Permission.DESTINATIONS_READ} />}>
              <Route
                path="/destinations"
                element={
                  <LazyAdminRoute>
                    <DestinationListPage />
                  </LazyAdminRoute>
                }
              />
            </Route>
            <Route element={<PermissionRoute requiredPermission={Permission.DESTINATIONS_CREATE} />}>
              <Route
                path="/destinations/new"
                element={
                  <LazyAdminRoute>
                    <DestinationFormPage />
                  </LazyAdminRoute>
                }
              />
            </Route>
            <Route element={<PermissionRoute requiredPermission={Permission.DESTINATIONS_UPDATE} />}>
              <Route
                path="/destinations/:id/edit"
                element={
                  <LazyAdminRoute>
                    <DestinationFormPage />
                  </LazyAdminRoute>
                }
              />
            </Route>

            {/* Places */}
            <Route element={<PermissionRoute requiredPermission={Permission.PLACES_READ} />}>
              <Route
                path="/places"
                element={
                  <LazyAdminRoute>
                    <PlaceListPage />
                  </LazyAdminRoute>
                }
              />
            </Route>
            <Route element={<PermissionRoute requiredPermission={Permission.PLACES_CREATE} />}>
              <Route
                path="/places/new"
                element={
                  <LazyAdminRoute>
                    <PlaceFormPage />
                  </LazyAdminRoute>
                }
              />
            </Route>
            <Route element={<PermissionRoute requiredPermission={Permission.PLACES_UPDATE} />}>
              <Route
                path="/places/:id/edit"
                element={
                  <LazyAdminRoute>
                    <PlaceFormPage />
                  </LazyAdminRoute>
                }
              />
            </Route>

            {/* Hotels */}
            <Route element={<PermissionRoute requiredPermission={Permission.ACCOMMODATIONS_READ} />}>
              <Route
                path="/hotels"
                element={
                  <LazyAdminRoute>
                    <HotelListPage />
                  </LazyAdminRoute>
                }
              />
            </Route>
            <Route element={<PermissionRoute requiredPermission={Permission.ACCOMMODATIONS_CREATE} />}>
              <Route
                path="/hotels/new"
                element={
                  <LazyAdminRoute>
                    <HotelFormPage />
                  </LazyAdminRoute>
                }
              />
            </Route>
            <Route element={<PermissionRoute requiredPermission={Permission.ACCOMMODATIONS_UPDATE} />}>
              <Route
                path="/hotels/:id/edit"
                element={
                  <LazyAdminRoute>
                    <HotelFormPage />
                  </LazyAdminRoute>
                }
              />
            </Route>

            {/* Rooms */}
            <Route element={<PermissionRoute requiredPermission={Permission.ROOMS_READ} />}>
              <Route
                path="/rooms"
                element={
                  <LazyAdminRoute>
                    <RoomListPage />
                  </LazyAdminRoute>
                }
              />
              <Route
                path="/hotels/:hotelId/rooms"
                element={
                  <LazyAdminRoute>
                    <RoomListPage />
                  </LazyAdminRoute>
                }
              />
            </Route>

            {/* Employees & Roles */}
            <Route element={<PermissionRoute requiredPermission={Permission.USERS_READ} />}>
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
            </Route>

            {/* Explicit Access Restricted fallback route */}
            <Route path="/unauthorized" element={<UnauthorizedPage />} />

            {/* Default redirect */}
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Route>
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
