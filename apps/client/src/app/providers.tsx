import { Provider } from 'react-redux';
import { MotionConfig } from 'framer-motion';
import { store } from '@/store';

interface ProvidersProps {
  children: React.ReactNode;
}

/**
 * App-level providers — Redux store, reduced-motion accessibility, future theme/i18n.
 */
export function Providers({ children }: ProvidersProps) {
  return (
    <Provider store={store}>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </Provider>
  );
}
