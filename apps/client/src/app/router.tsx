import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { RootLayout } from '@/components/layouts/RootLayout';
import { AuthLayout } from '@/components/layouts/AuthLayout';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { RegisterPage } from '@/features/auth/pages/RegisterPage';
import { DestinationsPage } from '@/features/destinations/pages/DestinationsPage';
import { DestinationDetailPage } from '@/features/destinations/pages/DestinationDetailPage';
import { HomePage } from '@/features/home/pages/HomePage';
import { BuildMyTripPage } from '@/features/trip-planning';

/**
 * Application router.
 *
 * Structure:
 * - /auth/*    → AuthLayout (no nav, centered forms)
 * - /*         → RootLayout (nav, footer, main content)
 */
export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Auth routes (public, no main navigation) */}
        <Route element={<AuthLayout />}>
          <Route path="/auth/login" element={<LoginPage />} />
          <Route path="/auth/register" element={<RegisterPage />} />
        </Route>



        {/* Main application routes */}
        <Route element={<RootLayout />}>
          <Route path="/destinations" element={<DestinationsPage />} />
          <Route path="/destinations/:slug" element={<DestinationDetailPage />} />
          <Route path="/build-my-trip" element={<BuildMyTripPage />} />
          <Route path="/" element={<HomePage />} />
        </Route>

        {/* Catch-all redirect */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
