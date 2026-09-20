import { Outlet } from 'react-router-dom';

/**
 * Root layout — wraps all main application routes.
 * Will include header/nav and footer in future phases.
 */
export function RootLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      {/* Future: <Header /> */}
      <main className="flex-1">
        <Outlet />
      </main>
      {/* Future: <Footer /> */}
    </div>
  );
}
