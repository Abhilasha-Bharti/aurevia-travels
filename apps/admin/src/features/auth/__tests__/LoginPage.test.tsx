// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { UserRole, UserStatus, type AuthUser } from '@aurevia/shared-types';
import authReducer from '../store/authSlice';
import { authApi, type AuthResponse } from '../api/auth.api';
import { LoginPage } from '../pages/LoginPage';

vi.mock('../api/auth.api', () => ({
  authApi: {
    login: vi.fn(),
    refresh: vi.fn(),
    logout: vi.fn(),
    getCurrentUser: vi.fn(),
    forgotPassword: vi.fn(),
    resetPassword: vi.fn(),
    changePassword: vi.fn(),
  },
}));

vi.mock('@/lib/api-client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api-client')>();
  return {
    ...actual,
    setAccessToken: vi.fn(),
  };
});

function createStore(overrides: { isLoading?: boolean; error?: string | null } = {}) {
  return configureStore({
    reducer: { auth: authReducer },
    preloadedState: {
      auth: {
        user: null,
        isAuthenticated: false,
        isInitialized: true,
        isLoading: overrides.isLoading ?? false,
        error: overrides.error ?? null,
      },
    },
  });
}

const staffUser: AuthUser = {
  id: 'admin-1',
  email: 'admin@aurevia.com',
  firstName: 'Asha',
  lastName: 'Rao',
  role: UserRole.ADMIN,
  status: UserStatus.ACTIVE,
  permissions: [],
};

function renderLoginPage(
  store = createStore(),
  initialEntries: Array<string | { pathname: string; state?: unknown }> = ['/login'],
) {
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={initialEntries}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/forgot-password" element={<div>Forgot Password Destination</div>} />
          <Route path="/dashboard" element={<div>Dashboard Workspace</div>} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
}

describe('Admin LoginPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders Aurevia branding, accessible form controls, Remember me, and Sign In button', () => {
    renderLoginPage();

    expect(screen.getByRole('heading', { name: /admin portal/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/email address/i)).toHaveAttribute('autocomplete', 'email');
    expect(screen.getByLabelText(/^password/i)).toHaveAttribute('autocomplete', 'current-password');
    expect(screen.getByRole('checkbox', { name: /remember me/i })).not.toBeChecked();
    expect(screen.getByRole('button', { name: /sign in/i })).toHaveAttribute('type', 'submit');
    expect(screen.getByRole('link', { name: /forgot password\?/i })).toHaveAttribute(
      'href',
      '/forgot-password',
    );
  });

  it('validates email and password using loginSchema before dispatching login', async () => {
    renderLoginPage();

    const emailInput = screen.getByLabelText(/email address/i);
    const passwordInput = screen.getByLabelText(/^password/i);
    const form = screen.getByRole('button', { name: /sign in/i }).closest('form')!;

    fireEvent.change(emailInput, { target: { value: 'invalid-email' } });
    fireEvent.change(passwordInput, { target: { value: 'Password123!' } });
    fireEvent.submit(form);

    expect(await screen.findByRole('alert')).toHaveTextContent(/valid email/i);
    expect(authApi.login).not.toHaveBeenCalled();

    fireEvent.change(emailInput, { target: { value: 'admin@aurevia.com' } });
    fireEvent.change(passwordInput, { target: { value: '' } });
    fireEvent.submit(form);

    expect(await screen.findByRole('alert')).toHaveTextContent(/password is required/i);
    expect(authApi.login).not.toHaveBeenCalled();
  });

  it('toggles password visibility with accurate aria-pressed state', () => {
    renderLoginPage();

    const passwordInput = screen.getByLabelText(/^password/i) as HTMLInputElement;
    const toggle = screen.getByRole('button', { name: /show password/i });

    expect(passwordInput.type).toBe('password');
    expect(toggle).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(toggle);
    expect(passwordInput.type).toBe('text');
    expect(screen.getByRole('button', { name: /hide password/i })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('submits credentials and rememberMe preference and navigates to /dashboard on success', async () => {
    vi.mocked(authApi.login).mockResolvedValueOnce({
      user: staffUser,
      accessToken: 'staff-access-jwt',
    });

    const store = createStore();
    renderLoginPage(store);

    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'ADMIN@Aurevia.com' },
    });
    fireEvent.change(screen.getByLabelText(/^password/i), {
      target: { value: 'AdminSecret123!' },
    });
    fireEvent.click(screen.getByRole('checkbox', { name: /remember me/i }));
    fireEvent.submit(screen.getByRole('button', { name: /sign in/i }).closest('form')!);

    await waitFor(() => {
      expect(screen.getByText('Dashboard Workspace')).toBeInTheDocument();
    });

    expect(authApi.login).toHaveBeenCalledOnce();
    expect(authApi.login).toHaveBeenCalledWith({
      email: 'admin@aurevia.com',
      password: 'AdminSecret123!',
      rememberMe: true,
    });
    expect(store.getState().auth.isAuthenticated).toBe(true);
  });

  it('shows accessible error alert and clears password on failed authentication', async () => {
    vi.mocked(authApi.login).mockRejectedValueOnce({
      response: { data: { error: { message: 'Invalid email or password' } } },
    });

    const store = createStore();
    renderLoginPage(store);

    const passwordInput = screen.getByLabelText(/^password/i) as HTMLInputElement;
    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'admin@aurevia.com' },
    });
    fireEvent.change(passwordInput, { target: { value: 'WrongPassword1!' } });
    fireEvent.submit(screen.getByRole('button', { name: /sign in/i }).closest('form')!);

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
    expect(passwordInput.value).toBe('');
    expect(store.getState().auth.isAuthenticated).toBe(false);
  });

  it('displays loading state and prevents duplicate submissions while login request is in flight', async () => {
    let resolveLogin!: (val: AuthResponse) => void;
    vi.mocked(authApi.login).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveLogin = resolve;
        }),
    );

    renderLoginPage();

    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'admin@aurevia.com' },
    });
    fireEvent.change(screen.getByLabelText(/^password/i), {
      target: { value: 'AdminSecret123!' },
    });

    const form = screen.getByRole('button', { name: /sign in/i }).closest('form')!;
    fireEvent.submit(form);
    fireEvent.submit(form);

    expect(authApi.login).toHaveBeenCalledTimes(1);
    const submitBtn = screen.getByRole('button', { name: /signing in/i });
    expect(submitBtn).toBeDisabled();
    expect(submitBtn).toHaveAttribute('aria-busy', 'true');

    resolveLogin({ user: staffUser, accessToken: 'staff-jwt' });
    await waitFor(() => {
      expect(screen.getByText('Dashboard Workspace')).toBeInTheDocument();
    });
  });

  it('navigates to /forgot-password when Forgot password link is activated', async () => {
    renderLoginPage();

    fireEvent.click(screen.getByRole('link', { name: /forgot password\?/i }));
    expect(await screen.findByText('Forgot Password Destination')).toBeInTheDocument();
  });

  it('renders non-error status notice banner when redirected after password change', () => {
    renderLoginPage(createStore(), [
      {
        pathname: '/login',
        state: {
          notice: 'Your password has been updated. Please sign in again with your new password.',
        },
      },
    ]);

    expect(screen.getByRole('status')).toHaveTextContent(/password has been updated/i);
  });
});
