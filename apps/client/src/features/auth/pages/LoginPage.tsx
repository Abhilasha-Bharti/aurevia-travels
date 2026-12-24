import { useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Loader2 } from 'lucide-react';
import { loginSchema } from '@aurevia/validation';
import { Button } from '@/components/ui/Button';
import { AuthAlert } from '@/features/auth/components/AuthAlert';
import { AuthField, PasswordVisibilityToggle } from '@/features/auth/components/AuthField';
import { clearError, loginUser } from '@/features/auth/store/authSlice';
import type { AppDispatch, RootState } from '@/store';

/**
 * Customer Login page using Phase 3A authSlice + shared loginSchema.
 */
export function LoginPage() {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const location = useLocation();
  const { isLoading, error } = useSelector((state: RootState) => state.auth);
  const authNotice = (location.state as { notice?: string } | null)?.notice;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const isSubmittingRef = useRef(false);

  const activeError = validationError || error;
  const isSubmitting = isLoading;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmittingRef.current || isLoading) return;

    setValidationError(null);
    dispatch(clearError());

    const parsed = loginSchema.safeParse({ email, password, rememberMe });
    if (!parsed.success) {
      setValidationError(parsed.error.errors[0]?.message || 'Please check your sign-in details');
      return;
    }

    try {
      isSubmittingRef.current = true;
      const result = await dispatch(loginUser(parsed.data));
      if (loginUser.fulfilled.match(result)) {
        navigate('/');
      } else {
        setPassword('');
      }
    } finally {
      isSubmittingRef.current = false;
    }
  };

  return (
    <div>
      <header className="mb-6 text-center">
        <h2 className="font-heading text-2xl font-semibold text-ivory sm:text-[26px]">
          Welcome Back
        </h2>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Sign in to continue planning your Aurevia journeys.
        </p>
      </header>

      {authNotice && !activeError && (
        <AuthAlert variant="success" className="mb-5">
          {authNotice}
        </AuthAlert>
      )}

      {activeError && (
        <AuthAlert variant="error" className="mb-5">
          {activeError}
        </AuthAlert>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <AuthField
          id="login-email"
          name="email"
          type="email"
          label="Email Address"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (validationError) setValidationError(null);
          }}
          required
          autoComplete="email"
          placeholder="you@example.com"
          disabled={isSubmitting}
          aria-invalid={Boolean(activeError) || undefined}
        />

        <AuthField
          id="login-password"
          name="password"
          type={showPassword ? 'text' : 'password'}
          label="Password"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            if (validationError) setValidationError(null);
          }}
          required
          autoComplete="current-password"
          placeholder="Enter your password"
          disabled={isSubmitting}
          aria-invalid={Boolean(activeError) || undefined}
          rightSlot={
            <PasswordVisibilityToggle
              visible={showPassword}
              onToggle={() => setShowPassword((prev) => !prev)}
              disabled={isSubmitting}
            />
          }
        />

        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <label
            htmlFor="login-rememberMe"
            className="inline-flex min-h-[36px] cursor-pointer items-center gap-2.5 select-none text-sm text-ivory/85"
          >
            <input
              id="login-rememberMe"
              name="rememberMe"
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              disabled={isSubmitting}
              className="h-4 w-4 rounded border-surface-border bg-surface-dark text-accent accent-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            />
            <span>Remember me</span>
          </label>

          <Link
            to="/auth/forgot-password"
            className="inline-flex min-h-[36px] items-center rounded-sm px-1 text-sm font-medium text-accent transition-colors hover:text-gold-300 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            Forgot password?
          </Link>
        </div>

        <div className="pt-1">
          <Button
            type="submit"
            variant="gold"
            size="lg"
            disabled={isSubmitting}
            className="h-11 w-full font-display text-sm font-semibold tracking-wide"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Signing in...</span>
              </>
            ) : (
              'Sign In'
            )}
          </Button>
        </div>
      </form>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        Don&apos;t have an account?{' '}
        <Link
          to="/auth/register"
          className="font-medium text-accent hover:text-gold-300 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-sm"
        >
          Create one
        </Link>
      </p>
    </div>
  );
}
