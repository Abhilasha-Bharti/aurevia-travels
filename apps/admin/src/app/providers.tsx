import { ReactNode } from 'react';
import { Provider } from 'react-redux';
import { store } from '../store';

/**
 * Aurevia Admin — Global Application Providers
 */
export function AppProviders({ children }: { children: ReactNode }) {
  return <Provider store={store}>{children}</Provider>;
}
