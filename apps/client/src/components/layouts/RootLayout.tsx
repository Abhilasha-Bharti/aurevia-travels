import { Outlet } from 'react-router-dom';
import { SessionRecoveryBanner } from '@/features/auth/components/SessionRecoveryBanner';
import { Header } from './Header';
import { Footer } from './Footer';

/**
 * Root layout — wraps all main application routes.
 * Includes global header/nav, public recovery notice, and footer.
 */
export function RootLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <Header />
      <SessionRecoveryBanner />
      <main tabIndex={-1} className="flex-1 focus:outline-none">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
