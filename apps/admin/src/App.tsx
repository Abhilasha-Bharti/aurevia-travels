import { AppProviders } from './app/providers';
import { AppRouter } from './app/router';

/**
 * Aurevia Admin — Application Shell
 *
 * Authentication is managed centrally via the features/auth module
 * using HTTP-only cookies and an in-memory access token.
 */
export default function App() {
  return (
    <AppProviders>
      <AppRouter />
    </AppProviders>
  );
}
