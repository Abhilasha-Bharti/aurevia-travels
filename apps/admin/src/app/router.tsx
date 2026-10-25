import { useEffect, useRef } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { AdminShell } from '../layouts/AdminShell';
import { DestinationListPage } from '../features/destinations/pages/DestinationListPage';
import { DestinationFormPage } from '../features/destinations/pages/DestinationFormPage';
import { PlaceListPage } from '../features/places/pages/PlaceListPage';
import { PlaceFormPage } from '../features/places/pages/PlaceFormPage';
import { HotelListPage } from '../features/hotels/pages/HotelListPage';
import { HotelFormPage } from '../features/hotels/pages/HotelFormPage';
import { LoginPage } from '../features/auth/pages/LoginPage';
import { ForgotPasswordPage } from '../features/auth/pages/ForgotPasswordPage';
import { ResetPasswordPage } from '../features/auth/pages/ResetPasswordPage';
import { DashboardPage } from '../features/dashboard/pages/DashboardPage';
import { EmployeesPage } from '../features/employees/pages/EmployeesPage';
import { RolesPage } from '../features/employees/pages/RolesPage';
import { initAuth, clearAuth } from '../features/auth/store/authSlice';
import type { AppDispatch, RootState } from '@/store';

/**
 * Loading state before auth initialization completes
 */
function FullScreenLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-900">
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#D4AF37] border-t-transparent" />
    </div>
  );
}

/**
 * Route protection wrapper
 */
function ProtectedRoute() {
  const { isAuthenticated, isInitialized } = useSelector((state: RootState) => state.auth);

  if (!isInitialized) return <FullScreenLoader />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <Outlet />;
}

/**
 * Public route wrapper (redirects to /destinations if already logged in)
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
          <Route path="/login" element={<LoginPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
        </Route>

        {/* Protected Admin Routes (Shell) */}
        <Route element={<ProtectedRoute />}>
          <Route element={<AdminShell />}>
            {/* Dashboard */}
            <Route path="/dashboard" element={<DashboardPage />} />

            {/* Destinations */}
            <Route path="/destinations" element={<DestinationListPage />} />
            <Route path="/destinations/new" element={<DestinationFormPage />} />
            <Route path="/destinations/:id/edit" element={<DestinationFormPage />} />

            {/* Places */}
            <Route path="/places" element={<PlaceListPage />} />
            <Route path="/places/new" element={<PlaceFormPage />} />
            <Route path="/places/:id/edit" element={<PlaceFormPage />} />

            {/* Hotels */}
            <Route path="/hotels" element={<HotelListPage />} />
            <Route path="/hotels/new" element={<HotelFormPage />} />
            <Route path="/hotels/:id/edit" element={<HotelFormPage />} />

            {/* Employees & Roles */}
            <Route path="/employees" element={<EmployeesPage />} />
            <Route path="/roles" element={<RolesPage />} />

            {/* Default redirect */}
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Route>
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
