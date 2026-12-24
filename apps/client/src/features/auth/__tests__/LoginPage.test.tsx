// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { UserRole, UserStatus } from '@aurevia/shared-types';
import authReducer from '../store/authSlice';
import { authApi } from '../api/auth.api';
import { LoginPage } from '../pages/LoginPage';

vi.mock('framer-motion', () => ({
  motion: {
    button: ({
      children,
      whileTap: _whileTap,
      ...props
    }: ButtonHTMLAttributes<HTMLButtonElement> & {
      children?: ReactNode;
      whileTap?: unknown;
    }) => <button {...props}>{children}</button>,
  },
}));

vi.mock('../api/auth.api', () => ({
  authApi: {
    login: vi.fn(),
    register: vi.fn(),
    refresh: vi.fn(),
    logout: vi.fn(),
    me: vi.fn(),
    forgotPassword: vi.fn(),
    resetPassword: vi.fn(),
  },
}));

function createUnauthStore() {
  return configureStore({
    reducer: { auth: authReducer },
    preloadedState: {
      auth: {
        user: null,
        accessToken: null,
        isAuthenticated: false,
        isInitialized: true,
        isInitializing: false,
        isLoading: false,
        error: null,
      },
    },
  });
}

function renderLogin(initialEntry: string | { pathname: string; state?: unknown } = '/auth/login') {
  const store = createUnauthStore();
  const utils = render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/auth/login" element={<LoginPage />} />
          <Route path="/auth/forgot-password" element={<div>Forgot Password View</div>} />
          <Route path="/auth/register" element={<div>Register View</div>} />
          <Route path="/" element={<div>Customer Home</div>} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );

  return { store, ...utils };
}

describe('Client LoginPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders Welcome Back heading, inputs, Remember me, and auth navigation links', () => {
    renderLogin({
      pathname: '/auth/login',
      state: { notice: 'Password has been reset successfully.' },
    });

    expect(screen.getByRole('heading', { name: /welcome back/i })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/password has been reset successfully/i);
    expect(screen.getByLabelText(/email address/i)).toHaveAttribute('autocomplete', 'email');
    expect(screen.getByLabelText(/^password/i)).toHaveAttribute('autocomplete', 'current-password');
    expect(screen.getByRole('checkbox', { name: /remember me/i })).not.toBeChecked();
    expect(screen.getByRole('link', { name: /forgot password\?/i })).toHaveAttribute(
      'href',
      '/auth/forgot-password',
    );
    expect(screen.getByRole('link', { name: /create one/i })).toHaveAttribute(
      'href',
      '/auth/register',
    );
  });

  it('validates email and required password using shared loginSchema before dispatching', async () => {
    renderLogin();

    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'not-an-email' },
    });
    fireEvent.change(screen.getByLabelText(/^password/i), {
      target: { value: 'SecretPass123' },
    });
    fireEvent.submit(screen.getByRole('button', { name: /sign in/i }).closest('form')!);

    expect(await screen.findByRole('alert')).toHaveTextContent(/valid email/i);
    expect(authApi.login).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'guest@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/^password/i), {
      target: { value: '' },
    });
    fireEvent.submit(screen.getByRole('button', { name: /sign in/i }).closest('form')!);

    expect(await screen.findByRole('alert')).toHaveTextContent(/password is required/i);
    expect(authApi.login).not.toHaveBeenCalled();
  });

  it('toggles password visibility with accessible state', () => {
    renderLogin();

    const passwordInput = screen.getByLabelText(/^password/i) as HTMLInputElement;
    const toggleBtn = screen.getByRole('button', { name: /show password/i });

    expect(passwordInput.type).toBe('password');
    expect(toggleBtn).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(toggleBtn);
    expect(passwordInput.type).toBe('text');
    expect(screen.getByRole('button', { name: /hide password/i })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    fireEvent.click(screen.getByRole('button', { name: /hide password/i }));
    expect(passwordInput.type).toBe('password');
  });

  it('submits Remember Me preference, shows loading state, prevents duplicate submission, and navigates on success', async () => {
    let resolveLogin!: (value: Awaited<ReturnType<typeof authApi.login>>) => void;
    vi.mocked(authApi.login).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveLogin = resolve;
        }),
    );

    const { store } = renderLogin();

    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: '  Guest@Example.COM ' },
    });
    fireEvent.change(screen.getByLabelText(/^password/i), {
      target: { value: 'ValidPass123!' },
    });
    fireEvent.click(screen.getByRole('checkbox', { name: /remember me/i }));

    const form = screen.getByRole('button', { name: /sign in/i }).closest('form')!;
    fireEvent.submit(form);
    fireEvent.submit(form);

    await waitFor(() => {
      expect(authApi.login).toHaveBeenCalledTimes(1);
    });
    expect(authApi.login).toHaveBeenCalledWith({
      email: 'guest@example.com',
      password: 'ValidPass123!',
      rememberMe: true,
    });
    expect(screen.getByRole('button', { name: /signing in/i })).toBeDisabled();

    resolveLogin({
      user: {
        id: 'cust-1',
        email: 'guest@example.com',
        firstName: 'Eleanor',
        lastName: 'Vance',
        role: UserRole.CUSTOMER,
        status: UserStatus.ACTIVE,
        permissions: [],
      },
      accessToken: 'jwt-customer-1',
    });

    await waitFor(() => {
      expect(screen.getByText('Customer Home')).toBeInTheDocument();
    });
    expect(store.getState().auth.isAuthenticated).toBe(true);
    expect(store.getState().auth.accessToken).toBe('jwt-customer-1');
  });

  it('shows server error alert and clears password when login fails', async () => {
    vi.mocked(authApi.login).mockRejectedValueOnce({
      response: {
        data: { error: { message: 'Invalid email or password' } },
      },
    });

    const { store } = renderLogin();

    const passwordInput = screen.getByLabelText(/^password/i) as HTMLInputElement;
    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'guest@example.com' },
    });
    fireEvent.change(passwordInput, {
      target: { value: 'WrongPassword123' },
    });

    fireEvent.submit(screen.getByRole('button', { name: /sign in/i }).closest('form')!);

    expect(await screen.findByRole('alert')).toHaveTextContent(/invalid email or password/i);
    expect(passwordInput.value).toBe('');
    expect(store.getState().auth.isAuthenticated).toBe(false);
  });
});
