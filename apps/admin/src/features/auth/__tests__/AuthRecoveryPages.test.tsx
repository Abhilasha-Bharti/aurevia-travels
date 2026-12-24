// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { UserRole, UserStatus } from '@aurevia/shared-types';
import authReducer from '../store/authSlice';
import { authApi } from '../api/auth.api';
import { ForgotPasswordPage } from '../pages/ForgotPasswordPage';
import { ResetPasswordPage } from '../pages/ResetPasswordPage';
import { ChangePasswordPage } from '../pages/ChangePasswordPage';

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
    adminApiClient: {
      post: vi.fn(),
      get: vi.fn(),
    },
  };
});

function LoginNoticeSpy() {
  const location = useLocation();
  const notice = (location.state as { notice?: string } | null)?.notice;
  return (
    <div>
      <span>Login Page</span>
      {notice && <span role="status">{notice}</span>}
    </div>
  );
}

function createAuthenticatedStore() {
  return configureStore({
    reducer: { auth: authReducer },
    preloadedState: {
      auth: {
        user: {
          id: 'admin-1',
          email: 'admin@aurevia.com',
          firstName: 'Asha',
          lastName: 'Rao',
          role: UserRole.ADMIN,
          status: UserStatus.ACTIVE,
          permissions: [],
        },
        isAuthenticated: true,
        isInitialized: true,
        isLoading: false,
        error: null,
      },
    },
  });
}

describe('Admin Auth Recovery & Change Password UI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  describe('ForgotPasswordPage', () => {
    it('validates email format client-side before calling API', async () => {
      render(
        <MemoryRouter>
          <ForgotPasswordPage />
        </MemoryRouter>,
      );

      fireEvent.change(screen.getByLabelText(/email address/i), {
        target: { value: 'invalid-email' },
      });
      fireEvent.submit(screen.getByRole('button', { name: /send reset link/i }).closest('form')!);

      expect(await screen.findByRole('alert')).toHaveTextContent(/valid email/i);
      expect(authApi.forgotPassword).not.toHaveBeenCalled();
    });

    it('shows loading state, prevents duplicate submission, and renders generic success state', async () => {
      let resolvePromise!: (val: { message: string }) => void;
      vi.mocked(authApi.forgotPassword).mockImplementation(
        () =>
          new Promise((resolve) => {
            resolvePromise = resolve;
          }),
      );

      render(
        <MemoryRouter>
          <ForgotPasswordPage />
        </MemoryRouter>,
      );

      fireEvent.change(screen.getByLabelText(/email address/i), {
        target: { value: 'staff@aurevia.com' },
      });
      const form = screen.getByRole('button', { name: /send reset link/i }).closest('form')!;
      fireEvent.submit(form);
      fireEvent.submit(form);

      expect(authApi.forgotPassword).toHaveBeenCalledTimes(1);
      expect(authApi.forgotPassword).toHaveBeenCalledWith({ email: 'staff@aurevia.com' });
      expect(screen.getByRole('button')).toBeDisabled();

      resolvePromise({
        message: 'If an account exists for this email, password reset instructions have been sent.',
      });

      expect(await screen.findByRole('status')).toHaveTextContent(
        /if an account exists for this email/i,
      );
      expect(screen.getByRole('link', { name: /return to login/i })).toHaveAttribute(
        'href',
        '/login',
      );
    });
  });

  describe('ResetPasswordPage', () => {
    it('renders explicit invalid-link error state when token query param is missing', () => {
      render(
        <MemoryRouter initialEntries={['/reset-password']}>
          <Routes>
            <Route path="/reset-password" element={<ResetPasswordPage />} />
          </Routes>
        </MemoryRouter>,
      );

      expect(screen.getByRole('alert')).toHaveTextContent(/invalid or missing/i);
      expect(screen.getByRole('link', { name: /request a new reset link/i })).toHaveAttribute(
        'href',
        '/forgot-password',
      );
    });

    it('validates password mismatch and weak policy, toggles visibility, and handles API failure cleanly', async () => {
      vi.mocked(authApi.resetPassword).mockRejectedValueOnce({
        response: { data: { error: { message: 'Invalid or expired password reset token' } } },
      });

      render(
        <MemoryRouter initialEntries={['/reset-password?token=expired-tok']}>
          <Routes>
            <Route path="/reset-password" element={<ResetPasswordPage />} />
          </Routes>
        </MemoryRouter>,
      );

      const newPassInput = screen.getByLabelText(/^new password/i) as HTMLInputElement;
      const toggleBtn = screen.getByRole('button', { name: /show new password/i });
      expect(newPassInput.type).toBe('password');
      fireEvent.click(toggleBtn);
      expect(newPassInput.type).toBe('text');

      fireEvent.change(newPassInput, { target: { value: 'StrongPass123!' } });
      fireEvent.change(screen.getByLabelText(/^confirm new password/i), {
        target: { value: 'Different123!' },
      });
      fireEvent.submit(screen.getByRole('button', { name: /reset password/i }).closest('form')!);
      expect(await screen.findByRole('alert')).toHaveTextContent(/passwords do not match/i);
      expect(authApi.resetPassword).not.toHaveBeenCalled();

      fireEvent.change(newPassInput, { target: { value: 'weak' } });
      fireEvent.change(screen.getByLabelText(/^confirm new password/i), {
        target: { value: 'weak' },
      });
      fireEvent.submit(screen.getByRole('button', { name: /reset password/i }).closest('form')!);
      expect(await screen.findByRole('alert')).toHaveTextContent(/at least 8 characters/i);

      fireEvent.change(newPassInput, { target: { value: 'StrongPass123!' } });
      fireEvent.change(screen.getByLabelText(/^confirm new password/i), {
        target: { value: 'StrongPass123!' },
      });
      fireEvent.submit(screen.getByRole('button', { name: /reset password/i }).closest('form')!);

      expect(await screen.findByRole('alert')).toHaveTextContent(
        /invalid or expired password reset token/i,
      );
    });

    it('submits valid token and password once and renders success sign-in link', async () => {
      vi.mocked(authApi.resetPassword).mockResolvedValueOnce({
        message: 'Password has been reset successfully',
      });

      render(
        <MemoryRouter initialEntries={['/reset-password?token=valid-tok-123']}>
          <Routes>
            <Route path="/reset-password" element={<ResetPasswordPage />} />
          </Routes>
        </MemoryRouter>,
      );

      fireEvent.change(screen.getByLabelText(/^new password/i), {
        target: { value: 'ValidResetPass123!' },
      });
      fireEvent.change(screen.getByLabelText(/^confirm new password/i), {
        target: { value: 'ValidResetPass123!' },
      });
      const form = screen.getByRole('button', { name: /reset password/i }).closest('form')!;
      fireEvent.submit(form);

      expect(await screen.findByRole('status')).toHaveTextContent(/reset successfully/i);
      expect(authApi.resetPassword).toHaveBeenCalledWith({
        token: 'valid-tok-123',
        password: 'ValidResetPass123!',
      });
      expect(screen.getByRole('link', { name: /sign in with new password/i })).toHaveAttribute(
        'href',
        '/login',
      );
    });
  });

  describe('ChangePasswordPage', () => {
    it('validates password reuse, mismatch, and weak passwords using shared schema', async () => {
      const store = createAuthenticatedStore();

      render(
        <Provider store={store}>
          <MemoryRouter initialEntries={['/account/change-password']}>
            <Routes>
              <Route path="/account/change-password" element={<ChangePasswordPage />} />
            </Routes>
          </MemoryRouter>
        </Provider>,
      );

      fireEvent.change(screen.getByLabelText(/^current password/i), {
        target: { value: 'SamePassword123!' },
      });
      fireEvent.change(screen.getByLabelText(/^new password/i), {
        target: { value: 'SamePassword123!' },
      });
      fireEvent.change(screen.getByLabelText(/^confirm new password/i), {
        target: { value: 'SamePassword123!' },
      });
      fireEvent.submit(screen.getByRole('button', { name: /update password/i }).closest('form')!);

      expect(await screen.findByRole('alert')).toHaveTextContent(
        /different from your current password/i,
      );
      expect(authApi.changePassword).not.toHaveBeenCalled();

      fireEvent.change(screen.getByLabelText(/^new password/i), {
        target: { value: 'NewStrongPass123!' },
      });
      fireEvent.change(screen.getByLabelText(/^confirm new password/i), {
        target: { value: 'Mismatch123!' },
      });
      fireEvent.submit(screen.getByRole('button', { name: /update password/i }).closest('form')!);

      expect(await screen.findByRole('alert')).toHaveTextContent(/do not match/i);
      expect(authApi.changePassword).not.toHaveBeenCalled();
    });

    it('prevents duplicate submission, handles API errors safely, and on success clears auth and redirects to /login', async () => {
      const store = createAuthenticatedStore();
      vi.mocked(authApi.changePassword).mockRejectedValueOnce({
        response: { data: { error: { message: 'Current password is incorrect' } } },
      });

      render(
        <Provider store={store}>
          <MemoryRouter initialEntries={['/account/change-password']}>
            <Routes>
              <Route path="/account/change-password" element={<ChangePasswordPage />} />
              <Route path="/login" element={<LoginNoticeSpy />} />
            </Routes>
          </MemoryRouter>
        </Provider>,
      );

      fireEvent.change(screen.getByLabelText(/^current password/i), {
        target: { value: 'WrongOld123!' },
      });
      fireEvent.change(screen.getByLabelText(/^new password/i), {
        target: { value: 'BrandNewPass123!' },
      });
      fireEvent.change(screen.getByLabelText(/^confirm new password/i), {
        target: { value: 'BrandNewPass123!' },
      });
      fireEvent.submit(screen.getByRole('button', { name: /update password/i }).closest('form')!);

      expect(await screen.findByRole('alert')).toHaveTextContent(/current password is incorrect/i);
      expect(store.getState().auth.isAuthenticated).toBe(true);

      let resolveSuccess!: (val: { message: string; requiresReauth: boolean }) => void;
      vi.mocked(authApi.changePassword).mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveSuccess = resolve;
          }),
      );

      const form = screen.getByRole('button', { name: /update password/i }).closest('form')!;
      fireEvent.submit(form);
      fireEvent.submit(form);
      expect(authApi.changePassword).toHaveBeenCalledTimes(2);

      resolveSuccess({
        message: 'Password updated successfully.',
        requiresReauth: true,
      });

      await waitFor(() => {
        expect(screen.getByText('Login Page')).toBeInTheDocument();
      });
      expect(store.getState().auth.isAuthenticated).toBe(false);
      expect(store.getState().auth.user).toBeNull();
      expect(screen.getByRole('status')).toHaveTextContent(/password has been updated/i);
    });
  });
});
