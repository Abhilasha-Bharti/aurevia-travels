// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { UserRole, UserStatus, type AuthUser } from '@aurevia/shared-types';
import { apiClient } from '@/lib/api-client';
import { RootLayout } from '@/components/layouts/RootLayout';
import { AuthLayout } from '@/components/layouts/AuthLayout';
import { ClientProtectedRoute } from '@/app/RouteGuards';
import authReducer, { initAuth } from '@/features/auth/store/authSlice';

vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: Record<string, unknown>) => <div {...props}>{children as never}</div>,
    button: ({
      children,
      whileTap: _wt,
      whileHover: _wh,
      ...props
    }: Record<string, unknown>) => <button {...props}>{children as never}</button>,
  },
  AnimatePresence: ({ children }: { children: unknown }) => <>{children}</>,
}));

const sampleCustomer: AuthUser = {
  id: 'cust-opt-b-1',
  email: 'eleanor@example.com',
  firstName: 'Eleanor',
  lastName: 'Vance',
  role: UserRole.CUSTOMER,
  status: UserStatus.ACTIVE,
  permissions: [],
};

function LocationProbe() {
  const location = useLocation();
  return <div data-testid="current-path">{location.pathname}</div>;
}

let appRootEl: HTMLDivElement | null = null;
let externalSiblingEl: HTMLDivElement | null = null;

function renderPublicApp(initialPath: string) {
  appRootEl = document.createElement('div');
  appRootEl.id = 'root';
  document.body.appendChild(appRootEl);

  externalSiblingEl = document.createElement('div');
  externalSiblingEl.id = 'external-widget';
  document.body.appendChild(externalSiblingEl);

  const store = configureStore({
    reducer: { auth: authReducer },
  });

  const view = render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[initialPath]}>
        <LocationProbe />
        <Routes>
          <Route element={<AuthLayout />}>
            <Route
              path="/auth/login"
              element={
                <div>
                  <h1 tabIndex={-1}>Login Page Content</h1>
                </div>
              }
            />
          </Route>
          <Route element={<ClientProtectedRoute />}>
            <Route path="/account" element={<div>Protected Account Content</div>} />
          </Route>
          <Route element={<RootLayout />}>
            <Route path="/" element={<div>Home Public Content</div>} />
            <Route
              path="/destinations/:slug"
              element={
                <div>
                  <div>Ladakh Destination Content</div>
                  <button type="button">Explore Destination</button>
                </div>
              }
            />
            <Route path="/build-my-trip" element={<div>Build My Trip Content</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </Provider>,
    { container: appRootEl },
  );

  return { ...view, store, appRootEl, externalSiblingEl };
}

describe('Client Session Recovery Modal — Admin UI Parity & Accessibility', () => {
  afterEach(() => {
    cleanup();
    appRootEl?.remove();
    appRootEl = null;
    externalSiblingEl?.remove();
    externalSiblingEl = null;
    document.documentElement.style.overflow = '';
    document.body.style.overflow = '';
    document.body.style.paddingRight = '';
    vi.restoreAllMocks();
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders centered Admin-styled modal in portal outside #root, isolates only #root, locks scroll, traps focus, and restores route & focus on success', async () => {
    document.documentElement.style.overflow = 'auto';
    document.body.style.overflow = 'scroll';

    let resolveRetryMe!: (value: unknown) => void;
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: { success: true, data: { accessToken: 'preserved-client-jwt' } },
    } as never);
    const getSpy = vi
      .spyOn(apiClient, 'get')
      .mockRejectedValueOnce({ response: { status: 503 } })
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveRetryMe = resolve;
          }) as never,
      );

    const { store, appRootEl: rootNode, externalSiblingEl: siblingNode } =
      renderPublicApp('/destinations/ladakh');

    const triggerBtn = screen.getByRole('button', { name: 'Explore Destination' });
    triggerBtn.focus();
    expect(document.activeElement).toBe(triggerBtn);

    await act(async () => {
      await store.dispatch(initAuth());
    });

    // Modal visual & Admin copy parity
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByText('Recovery Mode')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Session Verification Paused' })).toBeInTheDocument();
    expect(
      screen.getByText(
        /We are temporarily unable to verify your session\. Your protected account area remains locked until verification succeeds\./i,
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /dismiss/i })).not.toBeInTheDocument();

    // Rendered via document.body portal outside #root; #root isolated; sibling untouched
    expect(rootNode.contains(dialog)).toBe(false);
    expect(document.body.contains(dialog)).toBe(true);
    expect((rootNode as HTMLElement & { inert?: boolean }).inert).toBe(true);
    expect(rootNode).toHaveAttribute('aria-hidden', 'true');
    expect((siblingNode as HTMLElement & { inert?: boolean }).inert).toBeFalsy();
    expect(siblingNode).not.toHaveAttribute('aria-hidden');
    expect(document.documentElement.style.overflow).toBe('hidden');
    expect(document.body.style.overflow).toBe('hidden');

    // Exact page & route remain preserved behind backdrop and header auth menu stays locked
    expect(screen.getByTestId('current-path')).toHaveTextContent('/destinations/ladakh');
    expect(screen.getByText('Ladakh Destination Content')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /user account menu/i })).not.toBeInTheDocument();
    expect(store.getState().auth.isAuthenticated).toBe(false);

    // Initial focus moves to Retry Verification & Tab/Shift+Tab wrap strictly inside dialog
    const retryBtn = screen.getByRole('button', { name: /Retry Verification/i });
    const manualBtn = screen.getByRole('button', { name: /Sign In Manually/i });
    expect(document.activeElement).toBe(retryBtn);

    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(manualBtn);
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(document.activeElement).toBe(retryBtn);

    // Out-of-dialog focus attempt on Tab redirects back inside dialog
    siblingNode.tabIndex = 0;
    siblingNode.focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(document.activeElement).toBe(retryBtn);

    // Escape & backdrop click must NOT close modal or unlock #root
    fireEvent.keyDown(document, { key: 'Escape' });
    fireEvent.click(screen.getByTestId('session-recovery-backdrop'));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(rootNode).toHaveAttribute('aria-hidden', 'true');

    // Return focus to Retry Verification and trigger double-click
    retryBtn.focus();
    fireEvent.click(retryBtn);
    fireEvent.click(retryBtn);

    // Pending retry keeps modal mounted, disables buttons, holds focus inside modal, and calls /auth/me first
    const busyRetryBtn = screen.getByRole('button', { name: /Verifying Session\.\.\./i });
    expect(busyRetryBtn).toBeDisabled();
    expect(busyRetryBtn).toHaveAttribute('aria-busy', 'true');
    expect(dialog.contains(document.activeElement)).toBe(true);
    expect(postSpy).toHaveBeenCalledTimes(1);
    expect(getSpy).toHaveBeenCalledTimes(2);
    expect(getSpy).toHaveBeenNthCalledWith(2, '/auth/me', {
      headers: { Authorization: 'Bearer preserved-client-jwt' },
      _skipAuthRefresh: true,
    });

    // Complete verification cleanly: closes modal, unfreezes #root, restores overflow & focus, keeps URL
    await act(async () => {
      resolveRetryMe({ data: { success: true, data: sampleCustomer } });
    });

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect((rootNode as HTMLElement & { inert?: boolean }).inert).toBe(false);
    expect(rootNode).not.toHaveAttribute('aria-hidden');
    expect(document.documentElement.style.overflow).toBe('auto');
    expect(document.body.style.overflow).toBe('scroll');
    expect(document.activeElement).toBe(triggerBtn);
    expect(screen.getByTestId('current-path')).toHaveTextContent('/destinations/ladakh');
    expect(screen.getByRole('button', { name: /user account menu/i })).toBeInTheDocument();
    expect(store.getState().auth.status).toBe('authenticated');
  });

  it('restores focus to <main tabIndex={-1}> fallback after retry succeeds when cold-loaded without prior element focus', async () => {
    vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: { success: true, data: { accessToken: 'preserved-client-jwt' } },
    } as never);
    vi.spyOn(apiClient, 'get')
      .mockRejectedValueOnce({ response: { status: 503 } })
      .mockResolvedValueOnce({ data: { success: true, data: sampleCustomer } } as never);

    const { store } = renderPublicApp('/build-my-trip');
    expect(document.activeElement).toBe(document.body);

    await act(async () => {
      await store.dispatch(initAuth());
    });

    fireEvent.click(screen.getByRole('button', { name: /Retry Verification/i }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    const mainEl = document.querySelector('main[tabindex="-1"]');
    expect(document.activeElement).toBe(mainEl);
    expect(screen.getByTestId('current-path')).toHaveTextContent('/build-my-trip');
  });

  it('returns focus to Retry Verification if retry fails again with recoverable error', async () => {
    vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: { success: true, data: { accessToken: 'preserved-client-jwt' } },
    } as never);
    vi.spyOn(apiClient, 'get')
      .mockRejectedValueOnce({ response: { status: 503 } })
      .mockRejectedValueOnce({ response: { status: 503 } });

    const { store } = renderPublicApp('/');
    await act(async () => {
      await store.dispatch(initAuth());
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Retry Verification/i }));
    });

    const retryBtn = screen.getByRole('button', { name: /Retry Verification/i });
    expect(retryBtn).toBeEnabled();
    expect(document.activeElement).toBe(retryBtn);
    expect(store.getState().auth.status).toBe('recovery_error');
  });

  it('Sign In Manually clears recovery state, restores #root/scroll, navigates to /auth/login, and does NOT restore focus to previous page', async () => {
    vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: { success: true, data: { accessToken: 'preserved-client-jwt' } },
    } as never);
    vi.spyOn(apiClient, 'get').mockRejectedValueOnce({ response: { status: 503 } });

    const { store, appRootEl: rootNode } = renderPublicApp('/destinations/ladakh');
    const triggerBtn = screen.getByRole('button', { name: 'Explore Destination' });
    triggerBtn.focus();

    await act(async () => {
      await store.dispatch(initAuth());
    });

    fireEvent.click(screen.getByRole('button', { name: /Sign In Manually/i }));

    expect(screen.getByTestId('current-path')).toHaveTextContent('/auth/login');
    expect(screen.getByText('Login Page Content')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect((rootNode as HTMLElement & { inert?: boolean }).inert).toBe(false);
    expect(rootNode).not.toHaveAttribute('aria-hidden');
    expect(document.body.style.overflow).toBe('');
    expect(document.activeElement).not.toBe(triggerBtn);
    expect(document.activeElement?.tagName).not.toBe('MAIN');
    expect(store.getState().auth.status).toBe('unauthenticated');
    expect(store.getState().auth.accessToken).toBeNull();
  });

  it('does not show recovery modal on /auth/login', async () => {
    vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: { success: true, data: { accessToken: 'preserved-client-jwt' } },
    } as never);
    vi.spyOn(apiClient, 'get').mockRejectedValueOnce({ response: { status: 503 } });

    const { store } = renderPublicApp('/auth/login');
    await act(async () => {
      await store.dispatch(initAuth());
    });

    expect(screen.getByText('Login Page Content')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it.each([401, 403])(
    'transitions to unauthenticated without showing recovery modal when /auth/me returns HTTP %i',
    async (statusCode) => {
      vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
        data: { success: true, data: { accessToken: 'rejected-jwt' } },
      } as never);
      vi.spyOn(apiClient, 'get').mockRejectedValueOnce({ response: { status: statusCode } });

      const { store } = renderPublicApp('/destinations/ladakh');
      await act(async () => {
        await store.dispatch(initAuth());
      });

      expect(screen.getByTestId('current-path')).toHaveTextContent('/destinations/ladakh');
      expect(screen.getByText('Ladakh Destination Content')).toBeInTheDocument();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(store.getState().auth.status).toBe('unauthenticated');
      expect(store.getState().auth.accessToken).toBeNull();
    },
  );
});
