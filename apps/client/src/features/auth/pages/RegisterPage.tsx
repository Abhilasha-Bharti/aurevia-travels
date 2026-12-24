import { useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Loader2 } from 'lucide-react';
import { registerSchema } from '@aurevia/validation';
import { Button } from '@/components/ui/Button';
import { AuthAlert } from '@/features/auth/components/AuthAlert';
import { AuthField, PasswordVisibilityToggle } from '@/features/auth/components/AuthField';
import { PasswordRequirements } from '@/features/auth/components/PasswordRequirements';
import { clearError, registerUser } from '@/features/auth/store/authSlice';
import type { AppDispatch, RootState } from '@/store';

const REGISTER_FIELD_ORDER = ['firstName', 'lastName', 'email', 'phone', 'password'] as const;

function pickPrimaryRegisterError(
  errors: readonly { path: (string | number)[]; message: string }[],
): string {
  for (const field of REGISTER_FIELD_ORDER) {
    const match = errors.find((issue) => issue.path[0] === field);
    if (match?.message) return match.message;
  }
  return errors[0]?.message || 'Please check your registration details';
}

/**
 * Customer Registration page using shared registerSchema and Phase 3A registerUser thunk.
 */
export function RegisterPage() {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const { isLoading, error } = useSelector((state: RootState) => state.auth);

  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const isSubmittingRef = useRef(false);

  const activeError = validationError || error;
  const isSubmitting = isLoading;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (validationError) setValidationError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmittingRef.current || isLoading) return;

    setValidationError(null);
    dispatch(clearError());

    const trimmedPhone = form.phone.trim();
    const parsed = registerSchema.safeParse({
      firstName: form.firstName,
      lastName: form.lastName,
      email: form.email,
      password: form.password,
      ...(trimmedPhone ? { phone: trimmedPhone } : {}),
    });

    if (!parsed.success) {
      setValidationError(pickPrimaryRegisterError(parsed.error.errors));
      return;
    }

    if (form.password !== form.confirmPassword) {
      setValidationError('Passwords do not match');
      return;
    }

    try {
      isSubmittingRef.current = true;
      const result = await dispatch(registerUser(parsed.data));
      if (registerUser.fulfilled.match(result)) {
        navigate('/');
      }
    } finally {
      isSubmittingRef.current = false;
    }
  };

  return (
    <div>
      <header className="mb-6 text-center">
        <h2 className="font-heading text-2xl font-semibold text-ivory sm:text-[26px]">
          Create Your Account
        </h2>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Begin curating your bespoke journeys with Aurevia Travels.
        </p>
      </header>

      {activeError && (
        <AuthAlert variant="error" className="mb-5">
          {activeError}
        </AuthAlert>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-3">
          <AuthField
            id="register-firstName"
            name="firstName"
            type="text"
            label="First Name"
            value={form.firstName}
            onChange={handleChange}
            required
            autoComplete="given-name"
            placeholder="Eleanor"
            disabled={isSubmitting}
          />
          <AuthField
            id="register-lastName"
            name="lastName"
            type="text"
            label="Last Name"
            value={form.lastName}
            onChange={handleChange}
            required
            autoComplete="family-name"
            placeholder="Vance"
            disabled={isSubmitting}
          />
        </div>

        <AuthField
          id="register-email"
          name="email"
          type="email"
          label="Email Address"
          value={form.email}
          onChange={handleChange}
          required
          autoComplete="email"
          placeholder="you@example.com"
          disabled={isSubmitting}
        />

        <AuthField
          id="register-phone"
          name="phone"
          type="tel"
          label="Phone Number (Optional)"
          value={form.phone}
          onChange={handleChange}
          autoComplete="tel"
          maxLength={20}
          placeholder="+91 98765 43210"
          disabled={isSubmitting}
        />

        <AuthField
          id="register-password"
          name="password"
          type={showPassword ? 'text' : 'password'}
          label="Password"
          value={form.password}
          onChange={handleChange}
          required
          autoComplete="new-password"
          placeholder="Create a strong password"
          aria-describedby="register-password-requirements"
          disabled={isSubmitting}
          rightSlot={
            <PasswordVisibilityToggle
              visible={showPassword}
              onToggle={() => setShowPassword((prev) => !prev)}
              disabled={isSubmitting}
            />
          }
        />

        <PasswordRequirements id="register-password-requirements" password={form.password} />

        <AuthField
          id="register-confirmPassword"
          name="confirmPassword"
          type={showConfirmPassword ? 'text' : 'password'}
          label="Confirm Password"
          value={form.confirmPassword}
          onChange={handleChange}
          required
          autoComplete="new-password"
          placeholder="Re-enter your password"
          disabled={isSubmitting}
          rightSlot={
            <PasswordVisibilityToggle
              visible={showConfirmPassword}
              onToggle={() => setShowConfirmPassword((prev) => !prev)}
              disabled={isSubmitting}
              showLabel="Show confirm password"
              hideLabel="Hide confirm password"
            />
          }
        />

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
                <span>Creating Account...</span>
              </>
            ) : (
              'Create Account'
            )}
          </Button>
        </div>
      </form>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already have an account?{' '}
        <Link
          to="/auth/login"
          className="font-medium text-accent hover:text-gold-300 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-sm"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}
