import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { RootLayout } from '@/components/layout/RootLayout';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { RegisterPage } from '@/features/auth/pages/RegisterPage';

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
          <Route
            path="/"
            element={
              <div className="flex min-h-[60vh] items-center justify-center">
                <div className="text-center">
                  <h1 className="font-heading text-5xl font-bold text-accent">
                    Aurevia Travels
                  </h1>
                  <p className="mt-4 font-body text-lg text-muted-foreground">
                    Travel, Your Way — Coming Soon
                  </p>
                </div>
              </div>
            }
          />
        </Route>

        {/* Catch-all redirect */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
