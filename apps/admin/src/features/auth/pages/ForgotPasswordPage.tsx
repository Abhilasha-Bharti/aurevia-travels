import { useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { forgotPasswordSchema } from '@aurevia/validation';
import { Alert, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input } from '@/components/ui';
import { extractApiErrorMessage } from '@/lib/api-client';
import { authApi } from '../api/auth.api';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const isSubmittingRef = useRef(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmittingRef.current) return;

    setError(null);
    setSuccessMessage(null);

    const parsed = forgotPasswordSchema.safeParse({ email });
    if (!parsed.success) {
      setError(parsed.error.errors[0]?.message || 'Please enter a valid email address');
      return;
    }

    try {
      isSubmittingRef.current = true;
      setIsLoading(true);
      const result = await authApi.forgotPassword(parsed.data);
      setSuccessMessage(
        result.message ||
          'If an account exists for this email, password reset instructions have been sent.',
      );
    } catch (err) {
      setError(
        extractApiErrorMessage(err, 'Unable to process your request right now. Please try again.'),
      );
    } finally {
      isSubmittingRef.current = false;
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-ivory p-4 sm:p-6">
      <Card className="w-full max-w-md" padding="lg">
        <CardHeader className="text-center">
          <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-accent">
            <span className="font-heading text-lg font-bold">A</span>
          </div>
          <CardTitle className="text-2xl">Forgot Password</CardTitle>
          <CardDescription>
            Enter your staff email address to receive password reset instructions.
          </CardDescription>
        </CardHeader>

        <CardContent>
          {successMessage ? (
            <div className="space-y-6 text-center">
              <Alert variant="success">{successMessage}</Alert>
              <Link
                to="/login"
                className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium text-primary hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Return to login</span>
              </Link>
            </div>
          ) : (
            <form className="space-y-5" onSubmit={handleSubmit} noValidate>
              {error && <Alert variant="error">{error}</Alert>}

              <Input
                id="forgot-email"
                name="email"
                type="email"
                label="Email Address"
                autoComplete="email"
                required
                placeholder="name@aurevia.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isLoading}
              />

              <div className="flex flex-col gap-3 pt-1">
                <Button
                  type="submit"
                  fullWidth
                  isLoading={isLoading}
                  loadingText="Sending instructions..."
                >
                  Send Reset Link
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
