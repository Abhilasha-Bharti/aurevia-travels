import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { resetPasswordSchema } from '@aurevia/validation';
import { Button } from '@/components/ui/Button';
import { authApi } from '@/features/auth/api/auth.api';
import { AuthAlert } from '@/features/auth/components/AuthAlert';
import { AuthField, PasswordVisibilityToggle } from '@/features/auth/components/AuthField';
import { PasswordRequirements } from '@/features/auth/components/PasswordRequirements';
import { extractAuthErrorMessage } from '@/features/auth/utils/auth-errors';

/**
 * Customer Reset Password page (`/auth/reset-password`).
 * Captures the query token in component memory only and strips it from the visible URL.
 */
export function ResetPasswordPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [resetToken] = useState(() => searchParams.get('token')?.trim() ?? '');

  useEffect(() => {
    if (searchParams.has('token')) {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete('token');
      setSearchParams(nextParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isSubmittingRef = useRef(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmittingRef.current || isLoading) return;

    setError(null);

    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    const parsed = resetPasswordSchema.safeParse({ token: resetToken, password });
    if (!parsed.success) {
      setError(parsed.error.errors[0]?.message || 'Please check your password requirements');
      return;
    }

    try {
      isSubmittingRef.current = true;
      setIsLoading(true);
      const result = await authApi.resetPassword(parsed.data);
      const notice =
        result.message ||
        'Your password has been reset successfully. Sign in with your new password.';
      setPassword('');
      setConfirmPassword('');
      navigate('/auth/login', {
        replace: true,
        state: { notice },
      });
    } catch (err) {
      setError(
        extractAuthErrorMessage(
          err,
          'Invalid or expired password reset link. Please request a new one.',
        ),
      );
    } finally {
      isSubmittingRef.current = false;
      setIsLoading(false);
    }
  };

  if (!resetToken) {
    return (
      <div className="space-y-5">
        <header className="text-center">
          <h2 className="font-heading text-2xl font-semibold text-ivory sm:text-[26px]">
            Invalid Reset Link
          </h2>
          <p className="mt-1.5 text-sm text-muted-foreground">
            This password reset link is missing a security token or is incomplete.
          </p>
        </header>

        <AuthAlert variant="error">Invalid or missing password reset token.</AuthAlert>

        <div className="flex flex-col gap-3 pt-1">
          <Link
            to="/auth/forgot-password"
            className="inline-flex h-11 w-full items-center justify-center rounded-md bg-accent px-4 font-display text-sm font-semibold tracking-wide text-accent-foreground shadow-sm transition-colors hover:bg-accent/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            Request a New Reset Link
          </Link>
          <Link
            to="/auth/login"
            className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg text-sm font-medium text-muted-foreground transition-colors hover:text-ivory focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Return to Sign In</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      <header className="mb-6 text-center">
        <h2 className="font-heading text-2xl font-semibold text-ivory sm:text-[26px]">
          Set New Password
        </h2>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Choose a strong new password for your Aurevia Travels account.
        </p>
      </header>

      {error && (
        <div className="mb-5 space-y-2">
          <AuthAlert variant="error">{error}</AuthAlert>
          <p className="text-center text-xs text-muted-foreground">
            Need a fresh link?{' '}
            <Link
              to="/auth/forgot-password"
              className="font-medium text-accent hover:text-gold-300 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-sm"
            >
              Request another reset email
            </Link>
          </p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <AuthField
          id="reset-password"
          name="password"
          type={showPassword ? 'text' : 'password'}
          label="New Password"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            if (error) setError(null);
          }}
          required
          autoComplete="new-password"
          placeholder="Enter new password"
          aria-describedby="reset-password-requirements"
          disabled={isLoading}
          rightSlot={
            <PasswordVisibilityToggle
              visible={showPassword}
              onToggle={() => setShowPassword((prev) => !prev)}
              disabled={isLoading}
              showLabel="Show new password"
              hideLabel="Hide new password"
            />
          }
        />

        <PasswordRequirements id="reset-password-requirements" password={password} />

        <AuthField
          id="reset-confirm-password"
          name="confirmPassword"
          type={showConfirmPassword ? 'text' : 'password'}
          label="Confirm New Password"
          value={confirmPassword}
          onChange={(e) => {
            setConfirmPassword(e.target.value);
            if (error) setError(null);
          }}
          required
          autoComplete="new-password"
          placeholder="Re-enter new password"
          disabled={isLoading}
          rightSlot={
            <PasswordVisibilityToggle
              visible={showConfirmPassword}
              onToggle={() => setShowConfirmPassword((prev) => !prev)}
              disabled={isLoading}
              showLabel="Show confirm password"
              hideLabel="Hide confirm password"
            />
          }
        />

        <div className="flex flex-col gap-3 pt-1">
          <Button
            type="submit"
            variant="gold"
            size="lg"
            disabled={isLoading}
            className="h-11 w-full font-display text-sm font-semibold tracking-wide"
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Updating password...</span>
              </>
            ) : (
              'Reset Password'
            )}
          </Button>

          <Link
            to="/auth/login"
            className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg text-sm font-medium text-muted-foreground transition-colors hover:text-ivory focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Return to Sign In</span>
          </Link>
        </div>
      </form>
    </div>
  );
}
