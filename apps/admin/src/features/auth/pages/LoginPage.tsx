import { useRef, useState, type FormEvent } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, LockKeyhole, ShieldCheck } from 'lucide-react';
import { loginSchema } from '@aurevia/validation';
import {
  Alert,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Checkbox,
  Input,
} from '@/components/ui';
import type { AppDispatch, RootState } from '@/store';
import { clearError, loginUser } from '../store/authSlice';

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

    const result = loginSchema.safeParse({ email, password, rememberMe });
    if (!result.success) {
      setValidationError(result.error.errors[0]?.message || 'Please check your sign-in details');
      return;
    }

    try {
      isSubmittingRef.current = true;
      const res = await dispatch(loginUser(result.data));
      if (loginUser.fulfilled.match(res)) {
        navigate('/dashboard');
      } else {
        setPassword('');
      }
    } finally {
      isSubmittingRef.current = false;
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-ivory lg:flex-row">
      {/* Left Brand Editorial Panel (Desktop / Tablet Landscape lg+) */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-primary p-12 text-white lg:flex lg:w-[46%] xl:w-1/2 xl:p-20">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(255,255,255,0.12),transparent_60%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 -left-28 h-80 w-80 rounded-full bg-accent/15 blur-3xl"
        />

        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent shadow-sm">
            <span className="font-heading text-xl font-bold leading-none text-primary">A</span>
          </div>
          <div>
            <span className="block font-display text-xl font-bold tracking-[0.2em] text-white uppercase">
              Aurevia
            </span>
            <span className="block text-[11px] font-medium tracking-[0.18em] text-accent uppercase">
              Travels
            </span>
          </div>
        </div>

        <div className="relative z-10 max-w-md space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-medium tracking-wide text-accent-200">
            <ShieldCheck className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>Authorized Staff Workspace</span>
          </div>
          <h1 className="font-heading text-4xl font-semibold leading-tight tracking-tight text-white xl:text-5xl">
            Travel,{' '}
            <span className="text-accent">Your Way.</span>
          </h1>
          <p className="text-base leading-relaxed text-slate-300">
            Sign in to the Aurevia Travels operations console to curate destinations, manage stays
            and inquiries, and orchestrate bespoke client journeys.
          </p>
        </div>

        <div className="relative z-10 flex items-center gap-2 text-xs font-medium tracking-wider text-slate-400 uppercase">
          <LockKeyhole className="h-3.5 w-3.5 text-accent/80" aria-hidden="true" />
          <span>Protected Operations Access &copy; {new Date().getFullYear()} Aurevia Travels</span>
        </div>
      </aside>

      {/* Right Authentication Form Surface */}
      <main className="flex flex-1 items-center justify-center px-4 py-8 sm:px-6 lg:px-12 xl:px-16">
        <div className="w-full max-w-md min-w-0">
          {/* Compact Mobile / Tablet Brand Header */}
          <div className="mb-6 flex items-center justify-center gap-3 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-accent shadow-xs">
              <span className="font-heading text-lg font-bold leading-none">A</span>
            </div>
            <div>
              <span className="block font-display text-lg font-bold tracking-[0.18em] text-primary uppercase">
                Aurevia Travels
              </span>
              <span className="block text-[11px] font-medium tracking-wider text-accent-text uppercase">
                Operations Portal
              </span>
            </div>
          </div>

          <Card padding="lg" elevation="md" className="overflow-hidden">
            <CardHeader className="border-b-0 px-0 pt-0 pb-5">
              <CardTitle className="font-heading text-2xl font-semibold text-slate-900">
                Admin Portal
              </CardTitle>
              <CardDescription className="mt-1.5 text-sm text-slate-600">
                Sign in with your Aurevia Travels staff credentials to access your workspace.
              </CardDescription>
            </CardHeader>

            <CardContent className="p-0">
              <form className="space-y-5" onSubmit={handleSubmit} noValidate>
                {authNotice && !activeError && (
                  <Alert variant="success">{authNotice}</Alert>
                )}

                {activeError && <Alert variant="error">{activeError}</Alert>}

                <Input
                  id="email-address"
                  name="email"
                  type="email"
                  label="Email Address"
                  autoComplete="email"
                  required
                  placeholder="name@aurevia.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={isSubmitting}
                  aria-invalid={Boolean(activeError) || undefined}
                />

                <Input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  label="Password"
                  autoComplete="current-password"
                  required
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={isSubmitting}
                  aria-invalid={Boolean(activeError) || undefined}
                  rightAddon={
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      disabled={isSubmitting}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      aria-pressed={showPassword}
                      className="inline-flex min-h-[32px] min-w-[32px] items-center justify-center rounded-md px-1.5 text-slate-600 transition-colors hover:bg-slate-100 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  }
                />

                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                  <Checkbox
                    id="remember-me"
                    name="rememberMe"
                    label="Remember me"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    disabled={isSubmitting}
                  />

                  <Link
                    to="/forgot-password"
                    className="rounded-sm py-1 text-sm font-medium text-accent-text transition-colors hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                  >
                    Forgot password?
                  </Link>
                </div>

                <div className="pt-1">
                  <Button
                    type="submit"
                    variant="primary"
                    size="lg"
                    fullWidth
                    isLoading={isSubmitting}
                    loadingText="Signing in..."
                  >
                    Sign In
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
