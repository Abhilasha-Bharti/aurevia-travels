import { useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { forgotPasswordSchema } from '@aurevia/validation';
import { Button } from '@/components/ui/Button';
import { authApi } from '@/features/auth/api/auth.api';
import { AuthAlert } from '@/features/auth/components/AuthAlert';
import { AuthField } from '@/features/auth/components/AuthField';
import { extractAuthErrorMessage } from '@/features/auth/utils/auth-errors';

/**
 * Customer Forgot Password page (`/auth/forgot-password`).
 * Routes requests through Phase 3A `authApi.forgotPassword` (`portal: 'client'`).
 */
export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const isSubmittingRef = useRef(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmittingRef.current || isLoading) return;

    setError(null);
    setSuccessMessage(null);

    const parsed = forgotPasswordSchema.safeParse({ email, portal: 'client' });
    if (!parsed.success) {
      setError(parsed.error.errors[0]?.message || 'Please enter a valid email address');
      return;
    }

    try {
      isSubmittingRef.current = true;
      setIsLoading(true);
      const result = await authApi.forgotPassword({ email: parsed.data.email });
      setSuccessMessage(
        result.message ||
          'If an account exists for this email, password reset instructions have been sent.',
      );
    } catch (err) {
      setError(
        extractAuthErrorMessage(
          err,
          'Unable to process your request right now. Please try again.',
        ),
      );
    } finally {
      isSubmittingRef.current = false;
      setIsLoading(false);
    }
  };

  return (
    <div>
      <header className="mb-6 text-center">
        <h2 className="font-heading text-2xl font-semibold text-ivory sm:text-[26px]">
          Reset Your Password
        </h2>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Enter the email address associated with your account and we&apos;ll send you instructions
          to set a new password.
        </p>
      </header>

      {successMessage ? (
        <div className="space-y-6">
          <AuthAlert variant="success">{successMessage}</AuthAlert>

          <Link
            to="/auth/login"
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-surface-border bg-surface-dark px-4 text-sm font-medium text-ivory transition-colors hover:border-accent/50 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Sign In</span>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          {error && <AuthAlert variant="error">{error}</AuthAlert>}

          <AuthField
            id="forgot-email"
            name="email"
            type="email"
            label="Email Address"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (error) setError(null);
            }}
            required
            autoComplete="email"
            placeholder="you@example.com"
            disabled={isLoading}
            aria-invalid={Boolean(error) || undefined}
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
                  <span>Sending instructions...</span>
                </>
              ) : (
                'Send Reset Instructions'
              )}
            </Button>

            <Link
              to="/auth/login"
              className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg text-sm font-medium text-muted-foreground transition-colors hover:text-ivory focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to Sign In</span>
            </Link>
          </div>
        </form>
      )}
    </div>
  );
}
