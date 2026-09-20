import { Outlet, Link } from 'react-router-dom';

/**
 * Auth layout — used for login/register pages.
 * Centered card on dark background, no navigation.
 */
export function AuthLayout() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-surface-dark p-4">
      <div className="w-full max-w-md">
        {/* Brand */}
        <Link to="/" className="mb-8 block text-center">
          <h1 className="font-heading text-3xl font-bold text-accent">Aurevia</h1>
          <p className="mt-1 text-sm text-muted-foreground">Travel, Your Way</p>
        </Link>

        {/* Auth form container */}
        <div className="rounded-lg border border-surface-border bg-surface-card p-8 shadow-xl">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
