import { useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { resetPasswordSchema } from '@aurevia/validation';
import {
  Alert,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
} from '@/components/ui';
import { extractApiErrorMessage } from '@/lib/api-client';
import { authApi } from '../api/auth.api';
import { PasswordRequirements } from '../components/PasswordRequirements';

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token')?.trim() ?? '';

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const isSubmittingRef = useRef(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmittingRef.current) return;

    setError(null);
    setSuccessMessage(null);

    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    const parsed = resetPasswordSchema.safeParse({ token, password });
    if (!parsed.success) {
      setError(parsed.error.errors[0]?.message || 'Please check your password requirements');
      return;
    }

    try {
      isSubmittingRef.current = true;
      setIsLoading(true);
      const result = await authApi.resetPassword(parsed.data);
      setSuccessMessage(result.message || 'Password has been reset successfully.');
      setPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(
        extractApiErrorMessage(err, 'Invalid or expired password reset link. Please request a new one.'),
      );
    } finally {
      isSubmittingRef.current = false;
      setIsLoading(false);
    }
  };

  if (!token) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ivory p-4 sm:p-6">
        <Card className="w-full max-w-md" padding="lg">
          <CardHeader className="text-center">
            <CardTitle className="text-xl">Invalid Reset Link</CardTitle>
            <CardDescription>
              This password reset link is missing a token or is malformed.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-center">
            <Alert variant="error">Invalid or missing password reset token.</Alert>
            <div className="flex flex-col gap-2 pt-1">
              <Link
                to="/forgot-password"
                className="inline-flex min-h-[40px] items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                Request a new reset link
              </Link>
              <Link
                to="/login"
                className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg text-sm font-medium text-slate-600 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Return to login</span>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-ivory p-4 sm:p-6">
      <Card className="w-full max-w-md" padding="lg">
        <CardHeader className="text-center">
          <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-accent">
            <span className="font-heading text-lg font-bold">A</span>
          </div>
          <CardTitle className="text-2xl">Reset Password</CardTitle>
          <CardDescription>Choose a strong new password for your Admin account.</CardDescription>
        </CardHeader>

        <CardContent>
          {successMessage ? (
            <div className="space-y-6 text-center">
              <Alert variant="success">{successMessage}</Alert>
              <Link
                to="/login"
                className="inline-flex min-h-[40px] w-full items-center justify-center rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-white hover:bg-primary-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                Sign in with new password
              </Link>
            </div>
          ) : (
            <form className="space-y-5" onSubmit={handleSubmit} noValidate>
              {error && <Alert variant="error">{error}</Alert>}

              <Input
                id="reset-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                label="New Password"
                autoComplete="new-password"
                required
                placeholder="Enter new password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isLoading}
                aria-describedby="reset-password-requirements"
                rightAddon={
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide new password' : 'Show new password'}
                    aria-pressed={showPassword}
                    className="rounded p-1 text-slate-500 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                }
              />

              <PasswordRequirements id="reset-password-requirements" password={password} />

              <Input
                id="reset-confirm-password"
                name="confirmPassword"
                type={showConfirmPassword ? 'text' : 'password'}
                label="Confirm New Password"
                autoComplete="new-password"
                required
                placeholder="Re-enter new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                disabled={isLoading}
                rightAddon={
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={
                      showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
                    }
                    aria-pressed={showConfirmPassword}
                    className="rounded p-1 text-slate-500 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                }
              />

              <div className="flex flex-col gap-3 pt-1">
                <Button
                  type="submit"
                  fullWidth
                  isLoading={isLoading}
                  loadingText="Updating password..."
                >
                  Reset Password
                </Button>
                <Link
                  to="/login"
                  className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg text-sm font-medium text-slate-600 transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Back to login</span>
                </Link>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
