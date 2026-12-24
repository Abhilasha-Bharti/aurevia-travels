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
import { RegisterPage } from '../pages/RegisterPage';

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

function renderRegister() {
  const store = createUnauthStore();
  const utils = render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/auth/register']}>
        <Routes>
          <Route path="/auth/register" element={<RegisterPage />} />
          <Route path="/auth/login" element={<div>Login View</div>} />
          <Route path="/" element={<div>Customer Home</div>} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );

  return { store, ...utils };
}

describe('Client RegisterPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders registration fields, password requirements checklist, and sign-in link', () => {
    renderRegister();

    expect(screen.getByRole('heading', { name: /create your account/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/first name/i)).toHaveAttribute('autocomplete', 'given-name');
    expect(screen.getByLabelText(/last name/i)).toHaveAttribute('autocomplete', 'family-name');
    expect(screen.getByLabelText(/email address/i)).toHaveAttribute('autocomplete', 'email');
    expect(screen.getByLabelText(/phone number/i)).toHaveAttribute('autocomplete', 'tel');
    expect(screen.getByLabelText(/^password/i)).toHaveAttribute('autocomplete', 'new-password');
    expect(screen.getByLabelText(/^confirm password/i)).toHaveAttribute(
      'autocomplete',
      'new-password',
    );
    expect(screen.getByText(/8 to 128 characters/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /sign in/i })).toHaveAttribute('href', '/auth/login');
  });

  it('validates required names, email format, password policy, and password confirmation', async () => {
    renderRegister();

    const submit = () =>
      fireEvent.submit(screen.getByRole('button', { name: /create account/i }).closest('form')!);

    // Missing required First Name
    submit();
    expect(await screen.findByRole('alert')).toHaveTextContent(/first name is required/i);

    fireEvent.change(screen.getByLabelText(/first name/i), { target: { value: 'Eleanor' } });
    submit();
    expect(await screen.findByRole('alert')).toHaveTextContent(/last name is required/i);

    fireEvent.change(screen.getByLabelText(/last name/i), { target: { value: 'Vance' } });
    fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: 'bad-email' } });
    submit();
    expect(await screen.findByRole('alert')).toHaveTextContent(/valid email/i);

    // Invalid password policy
    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'eleanor@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/^password/i), { target: { value: 'weak' } });
    fireEvent.change(screen.getByLabelText(/^confirm password/i), { target: { value: 'weak' } });
    submit();
    expect(await screen.findByRole('alert')).toHaveTextContent(/at least 8 characters/i);

    // Password confirmation mismatch
    fireEvent.change(screen.getByLabelText(/^password/i), { target: { value: 'StrongPass123' } });
    fireEvent.change(screen.getByLabelText(/^confirm password/i), {
      target: { value: 'Different123' },
    });
    submit();
    expect(await screen.findByRole('alert')).toHaveTextContent(/passwords do not match/i);
    expect(authApi.register).not.toHaveBeenCalled();
  });

  it('toggles visibility independently for password and confirm password fields', () => {
    renderRegister();

    const passwordInput = screen.getByLabelText(/^password/i) as HTMLInputElement;
    const confirmInput = screen.getByLabelText(/^confirm password/i) as HTMLInputElement;

    expect(passwordInput.type).toBe('password');
    expect(confirmInput.type).toBe('password');

    fireEvent.click(screen.getByRole('button', { name: /^show password$/i }));
    expect(passwordInput.type).toBe('text');
    expect(confirmInput.type).toBe('password');

    fireEvent.click(screen.getByRole('button', { name: /^show confirm password$/i }));
    expect(confirmInput.type).toBe('text');
  });

  it('normalizes email, prevents duplicate submission, and navigates on registration success', async () => {
    let resolveRegister!: (value: Awaited<ReturnType<typeof authApi.register>>) => void;
    vi.mocked(authApi.register).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveRegister = resolve;
        }),
    );

    const { store } = renderRegister();

    fireEvent.change(screen.getByLabelText(/first name/i), { target: { value: '  Eleanor ' } });
    fireEvent.change(screen.getByLabelText(/last name/i), { target: { value: ' Vance  ' } });
    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: '  Eleanor.Vance@Example.COM ' },
    });
    fireEvent.change(screen.getByLabelText(/phone number/i), {
      target: { value: ' +91 98765 43210 ' },
    });
    fireEvent.change(screen.getByLabelText(/^password/i), { target: { value: 'StrongPass123' } });
    fireEvent.change(screen.getByLabelText(/^confirm password/i), {
      target: { value: 'StrongPass123' },
    });

    const form = screen.getByRole('button', { name: /create account/i }).closest('form')!;
    fireEvent.submit(form);
    fireEvent.submit(form);

    await waitFor(() => {
      expect(authApi.register).toHaveBeenCalledTimes(1);
    });
    expect(authApi.register).toHaveBeenCalledWith({
      firstName: 'Eleanor',
      lastName: 'Vance',
      email: 'eleanor.vance@example.com',
      phone: '+91 98765 43210',
      password: 'StrongPass123',
    });
    expect(screen.getByRole('button', { name: /creating account/i })).toBeDisabled();

    resolveRegister({
      user: {
        id: 'cust-2',
        email: 'eleanor.vance@example.com',
        firstName: 'Eleanor',
        lastName: 'Vance',
        role: UserRole.CUSTOMER,
        status: UserStatus.ACTIVE,
        permissions: [],
      },
      accessToken: 'jwt-new-customer',
    });

    await waitFor(() => {
      expect(screen.getByText('Customer Home')).toBeInTheDocument();
    });
    expect(store.getState().auth.isAuthenticated).toBe(true);
  });

  it('displays server conflict errors cleanly without breaking form state', async () => {
    vi.mocked(authApi.register).mockRejectedValueOnce({
      response: {
        data: { error: { message: 'An account with this email already exists' } },
      },
    });

    const { store } = renderRegister();

    fireEvent.change(screen.getByLabelText(/first name/i), { target: { value: 'Eleanor' } });
    fireEvent.change(screen.getByLabelText(/last name/i), { target: { value: 'Vance' } });
    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'eleanor@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/^password/i), { target: { value: 'StrongPass123' } });
    fireEvent.change(screen.getByLabelText(/^confirm password/i), {
      target: { value: 'StrongPass123' },
    });

    fireEvent.submit(screen.getByRole('button', { name: /create account/i }).closest('form')!);

    expect(await screen.findByRole('alert')).toHaveTextContent(/already exists/i);
    expect(store.getState().auth.isAuthenticated).toBe(false);
  });
});
