import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { loginUser, clearError } from '../store/authSlice';
import type { AppDispatch, RootState } from '@/store';
import { loginSchema } from '@aurevia/validation';

export function LoginPage() {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const { isLoading, error } = useSelector((state: RootState) => state.auth);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);
    dispatch(clearError());

    // Validate inputs
    const result = loginSchema.safeParse({ email, password, rememberMe });
    if (!result.success) {
      setValidationError(result.error.errors[0].message);
      return;
    }

    const res = await dispatch(loginUser({ email, password, rememberMe }));
    if (loginUser.fulfilled.match(res)) {
      navigate('/dashboard');
    } else {
      // Clear password on failed authentication attempt
      setPassword('');
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-50 md:flex-row flex-col">
      {/* Left side - Brand/Visual (Hidden on mobile) */}
      <div className="hidden md:flex md:w-1/2 flex-col justify-between bg-[#0B2345] p-12 text-white lg:p-24 relative overflow-hidden">
        {/* Subtle decorative elements for premium feel */}
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-white via-transparent to-transparent"></div>
        <div className="absolute -bottom-32 -left-32 h-96 w-96 rounded-full bg-[#D4AF37] opacity-5 blur-3xl"></div>
        
        <div className="relative z-10">
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded bg-[#D4AF37] flex items-center justify-center">
              <span className="text-xl font-bold text-[#0B2345] leading-none">A</span>
            </div>
            <h1 className="text-2xl font-bold tracking-widest uppercase text-white">Aurevia</h1>
          </div>
        </div>

        <div className="relative z-10 max-w-md">
          <h2 className="text-4xl font-light leading-tight tracking-tight text-white mb-6">
            Travel, <br />
            <span className="font-semibold text-[#D4AF37]">Your Way.</span>
          </h2>
          <p className="text-lg text-slate-300 font-light leading-relaxed">
            Welcome to the Aurevia Travels command center. Manage curated itineraries, premium stays, and unforgettable experiences globally.
          </p>
        </div>

        <div className="relative z-10">
          <p className="text-xs font-medium uppercase tracking-widest text-slate-400">
            Secure Admin Workspace &copy; {new Date().getFullYear()}
          </p>
        </div>
      </div>

      {/* Right side - Login Form */}
      <div className="flex w-full md:w-1/2 flex-col items-center justify-center p-8 sm:p-12 lg:p-24 bg-white relative">
        <div className="w-full max-w-sm">
          
          {/* Mobile brand header */}
          <div className="md:hidden flex items-center justify-center gap-3 mb-12">
            <div className="h-8 w-8 rounded bg-[#0B2345] flex items-center justify-center">
              <span className="text-xl font-bold text-[#D4AF37] leading-none">A</span>
            </div>
            <h1 className="text-2xl font-bold tracking-widest uppercase text-[#0B2345]">Aurevia</h1>
          </div>

          <div className="mb-10 text-center md:text-left">
            <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
              Admin Portal
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              Please sign in to access your workspace.
            </p>
          </div>

          <form className="space-y-5" onSubmit={handleSubmit}>
            {/* Global/Validation Errors */}
            {(error || validationError) && (
              <div className="rounded border border-red-200 bg-red-50 p-4" role="alert" aria-live="assertive">
                <p className="text-sm font-medium text-red-800">
                  {validationError || error}
                </p>
              </div>
            )}

            <div>
              <label
                htmlFor="email-address"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Email Address
              </label>
              <input
                id="email-address"
                name="email"
                type="email"
                autoComplete="email"
                required
                className="block w-full rounded-md border border-slate-300 px-4 py-2.5 text-slate-900 placeholder:text-slate-500 focus:border-[#0B2345] focus:outline-none focus:ring-1 focus:ring-[#0B2345] sm:text-sm transition-colors"
                placeholder="name@aurevia.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isLoading}
                aria-invalid={!!(error || validationError)}
              />
            </div>
            
            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  className="block w-full rounded-md border border-slate-300 px-4 py-2.5 pr-12 text-slate-900 placeholder:text-slate-500 focus:border-[#0B2345] focus:outline-none focus:ring-1 focus:ring-[#0B2345] sm:text-sm transition-colors"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={isLoading}
                  aria-invalid={!!(error || validationError)}
                />
                <button
                  type="button"
                  className="absolute inset-y-0 right-0 flex items-center pr-4 text-xs font-medium text-slate-500 hover:text-slate-800 focus:outline-none focus:text-slate-800"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between mt-4">
              <div className="flex items-center">
                <input
                  id="remember-me"
                  name="remember-me"
                  type="checkbox"
                  className="h-4 w-4 rounded border-slate-300 text-[#0B2345] focus:ring-[#0B2345]"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  disabled={isLoading}
                />
                <label htmlFor="remember-me" className="ml-2 block text-sm text-slate-700">
                  Remember Me
                </label>
              </div>

              <div className="text-sm">
                <a href="/forgot-password" onClick={(e) => { e.preventDefault(); navigate('/forgot-password'); }} className="font-medium text-[#D4AF37] hover:text-[#B3932F]">
                  Forgot password?
                </a>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={isLoading}
                className="flex w-full justify-center items-center rounded-md border border-transparent bg-[#0B2345] px-4 py-3 text-sm font-medium text-white shadow-sm hover:bg-[#081831] focus:outline-none focus:ring-2 focus:ring-[#0B2345] focus:ring-offset-2 disabled:opacity-70 disabled:cursor-not-allowed transition-all"
                aria-busy={isLoading}
              >
                {isLoading ? (
                  <>
                    <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Authenticating...
                  </>
                ) : (
                  'Sign In'
                )}
              </button>
            </div>
          </form>
          
        </div>
      </div>
    </div>
  );
}
