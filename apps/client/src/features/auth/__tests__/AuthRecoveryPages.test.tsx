// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { apiClient } from '@/lib/api-client';
import { ForgotPasswordPage } from '../pages/ForgotPasswordPage';
import { ResetPasswordPage } from '../pages/ResetPasswordPage';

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

vi.mock('@/lib/api-client', () => ({
  apiClient: {
    post: vi.fn(),
    get: vi.fn(),
  },
  resetUnauthorizedNotification: vi.fn(),
  isAuthNoRetryRequest: vi.fn(),
}));

function LoginNoticeSpy() {
  const location = useLocation();
  const notice = (location.state as { notice?: string } | null)?.notice;
  return (
    <div>
      <span>Customer Login View</span>
      {notice && <span role="status">{notice}</span>}
    </div>
  );
}

function ResetUrlObserver() {
  const location = useLocation();
  return <span data-testid="current-location-search">{location.search}</span>;
}

describe('Client Auth Recovery Pages — ForgotPasswordPage & ResetPasswordPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  describe('ForgotPasswordPage', () => {
    it('renders email recovery form and back-to-login link', () => {
      render(
        <MemoryRouter initialEntries={['/auth/forgot-password']}>
          <ForgotPasswordPage />
        </MemoryRouter>,
      );

      expect(screen.getByRole('heading', { name: /reset your password/i })).toBeInTheDocument();
      expect(screen.getByLabelText(/email address/i)).toHaveAttribute('autocomplete', 'email');
      expect(screen.getByRole('link', { name: /back to sign in/i })).toHaveAttribute(
        'href',
        '/auth/login',
      );
    });

    it('rejects invalid email client-side before sending any request', async () => {
      render(
        <MemoryRouter initialEntries={['/auth/forgot-password']}>
          <ForgotPasswordPage />
        </MemoryRouter>,
      );

      fireEvent.change(screen.getByLabelText(/email address/i), {
        target: { value: 'invalid-email' },
      });
      fireEvent.submit(
        screen.getByRole('button', { name: /send reset instructions/i }).closest('form')!,
      );

      expect(await screen.findByRole('alert')).toHaveTextContent(/valid email/i);
      expect(apiClient.post).not.toHaveBeenCalled();
    });

    it('sends portal: "client" through Phase 3A authApi, prevents duplicate submission, and renders generic success', async () => {
      let resolvePost!: (value: { data: { success: boolean; data: { message: string } } }) => void;
      vi.mocked(apiClient.post).mockImplementation(
        () =>
          new Promise((resolve) => {
            resolvePost = resolve;
          }),
      );

      render(
        <MemoryRouter initialEntries={['/auth/forgot-password']}>
          <ForgotPasswordPage />
        </MemoryRouter>,
      );

      fireEvent.change(screen.getByLabelText(/email address/i), {
        target: { value: '  Guest@Example.COM ' },
      });

      const form = screen
        .getByRole('button', { name: /send reset instructions/i })
        .closest('form')!;
      fireEvent.submit(form);
      fireEvent.submit(form);

      expect(apiClient.post).toHaveBeenCalledTimes(1);
      expect(apiClient.post).toHaveBeenCalledWith('/auth/forgot-password', {
        email: 'guest@example.com',
        portal: 'client',
      });
      expect(screen.getByRole('button', { name: /sending instructions/i })).toBeDisabled();

      resolvePost({
        data: {
          success: true,
          data: {
            message:
              'If an account exists for this email, password reset instructions have been sent.',
          },
        },
      });

      expect(await screen.findByRole('status')).toHaveTextContent(
        /if an account exists for this email/i,
      );
      expect(screen.getByRole('link', { name: /back to sign in/i })).toHaveAttribute(
        'href',
        '/auth/login',
      );
    });

    it('displays safe feedback on rate-limit (429) and network errors', async () => {
      vi.mocked(apiClient.post).mockRejectedValueOnce({
        response: { status: 429 },
      });

      render(
        <MemoryRouter initialEntries={['/auth/forgot-password']}>
          <ForgotPasswordPage />
        </MemoryRouter>,
      );

      fireEvent.change(screen.getByLabelText(/email address/i), {
        target: { value: 'guest@example.com' },
      });
      const form = screen
        .getByRole('button', { name: /send reset instructions/i })
        .closest('form')!;
      fireEvent.submit(form);

      expect(await screen.findByRole('alert')).toHaveTextContent(/too many attempts/i);

      vi.mocked(apiClient.post).mockRejectedValueOnce(new Error('Network Error'));
      fireEvent.submit(form);

      expect(await screen.findByRole('alert')).toHaveTextContent(/unable to connect/i);
    });
  });

  describe('ResetPasswordPage', () => {
    it('renders missing-token error state with recovery and login links when query token is absent', () => {
      render(
        <MemoryRouter initialEntries={['/auth/reset-password']}>
          <Routes>
            <Route path="/auth/reset-password" element={<ResetPasswordPage />} />
          </Routes>
        </MemoryRouter>,
      );

      expect(screen.getByRole('heading', { name: /invalid reset link/i })).toBeInTheDocument();
      expect(screen.getByRole('alert')).toHaveTextContent(/invalid or missing/i);
      expect(screen.getByRole('link', { name: /request a new reset link/i })).toHaveAttribute(
        'href',
        '/auth/forgot-password',
      );
      expect(screen.getByRole('link', { name: /return to sign in/i })).toHaveAttribute(
        'href',
        '/auth/login',
      );
    });

    it('strips token from visible URL, validates password rules/confirmation, and displays expired-token errors', async () => {
      vi.mocked(apiClient.post).mockRejectedValueOnce({
        response: {
          status: 400,
          data: { error: { message: 'Invalid or expired password reset token' } },
        },
      });

      render(
        <MemoryRouter initialEntries={['/auth/reset-password?token=secret-url-tok-999']}>
          <Routes>
            <Route
              path="/auth/reset-password"
              element={
                <>
                  <ResetUrlObserver />
                  <ResetPasswordPage />
                </>
              }
            />
          </Routes>
        </MemoryRouter>,
      );

      // Token should be removed cleanly from the visible URL query string
      await waitFor(() => {
        expect(screen.getByTestId('current-location-search').textContent).toBe('');
      });

      const newPasswordInput = screen.getByLabelText(/^new password/i) as HTMLInputElement;
      const confirmInput = screen.getByLabelText(/^confirm new password/i) as HTMLInputElement;

      // Toggle visibility
      expect(newPasswordInput.type).toBe('password');
      fireEvent.click(screen.getByRole('button', { name: /show new password/i }));
      expect(newPasswordInput.type).toBe('text');

      // Mismatch validation
      fireEvent.change(newPasswordInput, { target: { value: 'StrongPass123' } });
      fireEvent.change(confirmInput, { target: { value: 'Mismatch123' } });
      fireEvent.submit(screen.getByRole('button', { name: /reset password/i }).closest('form')!);
      expect(await screen.findByRole('alert')).toHaveTextContent(/passwords do not match/i);
      expect(apiClient.post).not.toHaveBeenCalled();

      // Weak password policy validation
      fireEvent.change(newPasswordInput, { target: { value: 'weak' } });
      fireEvent.change(confirmInput, { target: { value: 'weak' } });
      fireEvent.submit(screen.getByRole('button', { name: /reset password/i }).closest('form')!);
      expect(await screen.findByRole('alert')).toHaveTextContent(/at least 8 characters/i);
      expect(apiClient.post).not.toHaveBeenCalled();

      // Expired/invalid token server error (uses captured token even though URL was stripped)
      fireEvent.change(newPasswordInput, { target: { value: 'StrongPass123' } });
      fireEvent.change(confirmInput, { target: { value: 'StrongPass123' } });
      fireEvent.submit(screen.getByRole('button', { name: /reset password/i }).closest('form')!);

      expect(await screen.findByRole('alert')).toHaveTextContent(
        /invalid or expired password reset token/i,
      );
      expect(apiClient.post).toHaveBeenCalledWith('/auth/reset-password', {
        token: 'secret-url-tok-999',
        password: 'StrongPass123',
      });
    });

    it('never logs or persists token, prevents duplicate submission, and redirects to login with notice on success', async () => {
      const consoleLogSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
      const consoleInfoSpy = vi.spyOn(console, 'info').mockImplementation(() => {});
      const consoleDebugSpy = vi.spyOn(console, 'debug').mockImplementation(() => {});
      const localSetSpy = vi.spyOn(Storage.prototype, 'setItem');

      let resolveReset!: (value: { data: { success: boolean; data: { message: string } } }) => void;
      vi.mocked(apiClient.post).mockImplementation(
        () =>
          new Promise((resolve) => {
            resolveReset = resolve;
          }),
      );

      render(
        <MemoryRouter initialEntries={['/auth/reset-password?token=sensitive-reset-tok-abc']}>
          <Routes>
            <Route path="/auth/reset-password" element={<ResetPasswordPage />} />
            <Route path="/auth/login" element={<LoginNoticeSpy />} />
          </Routes>
        </MemoryRouter>,
      );

      fireEvent.change(screen.getByLabelText(/^new password/i), {
        target: { value: 'FreshValidPass123!' },
      });
      fireEvent.change(screen.getByLabelText(/^confirm new password/i), {
        target: { value: 'FreshValidPass123!' },
      });

      const form = screen.getByRole('button', { name: /reset password/i }).closest('form')!;
      fireEvent.submit(form);
      fireEvent.submit(form);

      expect(apiClient.post).toHaveBeenCalledTimes(1);
      expect(apiClient.post).toHaveBeenCalledWith('/auth/reset-password', {
        token: 'sensitive-reset-tok-abc',
        password: 'FreshValidPass123!',
      });
      expect(screen.getByRole('button', { name: /updating password/i })).toBeDisabled();

      resolveReset({
        data: {
          success: true,
          data: { message: 'Password has been reset successfully' },
        },
      });

      await waitFor(
        () => {
          expect(screen.getByText('Customer Login View')).toBeInTheDocument();
        },
        { timeout: 3000 },
      );
      expect(screen.getByRole('status')).toHaveTextContent(/password has been reset successfully/i);

      const allLogged = [
        ...consoleLogSpy.mock.calls.flat(),
        ...consoleInfoSpy.mock.calls.flat(),
        ...consoleDebugSpy.mock.calls.flat(),
      ]
        .map(String)
        .join(' ');
      expect(allLogged).not.toContain('sensitive-reset-tok-abc');
      expect(localSetSpy).not.toHaveBeenCalled();
    });
  });
});
