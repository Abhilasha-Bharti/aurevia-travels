import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { resetPasswordSchema } from '@aurevia/validation';
import { authApi } from '../api/auth.api';

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  // If no token is present in the URL, show error immediately
  if (!token) {
    return (
      <div className="flex min-h-screen bg-slate-50 items-center justify-center p-4">
        <div className="w-full max-w-md bg-white p-8 rounded-lg shadow-sm border border-slate-200 text-center">
          <div className="rounded border border-red-200 bg-red-50 p-4 mb-6">
            <p className="text-sm font-medium text-red-800">Invalid or missing reset token.</p>
          </div>
          <button
            onClick={() => navigate('/login')}
            className="text-sm font-medium text-[#0B2345] hover:text-[#081831]"
          >
            Return to login
          </button>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    const result = resetPasswordSchema.safeParse({ token, password });
    if (!result.success) {
      setError(result.error.errors[0].message);
      return;
    }

    try {
      setIsLoading(true);
      await authApi.resetPassword({ token, password });
      setSuccess(true);
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to reset password');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-50 items-center justify-center p-4">
      <div className="w-full max-w-md bg-white p-8 rounded-lg shadow-sm border border-slate-200">
        <div className="mb-8 text-center">
          <h2 className="text-2xl font-bold text-slate-900">Reset Password</h2>
          <p className="mt-2 text-sm text-slate-500">
            Please enter your new password below.
          </p>
        </div>

        {success ? (
          <div className="text-center">
            <div className="rounded border border-emerald-200 bg-emerald-50 p-4 mb-6">
              <p className="text-sm font-medium text-emerald-800">
                Password has been reset successfully.
              </p>
            </div>
            <button
              onClick={() => navigate('/login')}
              className="text-sm font-medium text-[#0B2345] hover:text-[#081831]"
            >
              Sign in with new password
            </button>
          </div>
        ) : (
          <form className="space-y-6" onSubmit={handleSubmit}>
            {error && (
              <div className="rounded border border-red-200 bg-red-50 p-4">
                <p className="text-sm font-medium text-red-800">{error}</p>
              </div>
            )}

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-slate-700">
                New Password
              </label>
              <div className="relative mt-1.5">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  className="block w-full rounded-md border border-slate-300 px-4 py-2.5 pr-12 text-slate-900 placeholder:text-slate-500 focus:border-[#0B2345] focus:outline-none focus:ring-1 focus:ring-[#0B2345] sm:text-sm"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={isLoading}
                />
                <button
                  type="button"
                  className="absolute inset-y-0 right-0 flex items-center pr-4 text-xs font-medium text-slate-500 hover:text-slate-800 focus:outline-none"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="confirmPassword" className="block text-sm font-medium text-slate-700">
                Confirm Password
              </label>
              <div className="relative mt-1.5">
                <input
                  id="confirmPassword"
                  type={showPassword ? 'text' : 'password'}
                  required
                  className="block w-full rounded-md border border-slate-300 px-4 py-2.5 text-slate-900 placeholder:text-slate-500 focus:border-[#0B2345] focus:outline-none focus:ring-1 focus:ring-[#0B2345] sm:text-sm"
                  placeholder="••••••••"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  disabled={isLoading}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="flex w-full justify-center items-center rounded-md bg-[#0B2345] px-4 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-[#081831] focus:outline-none focus:ring-2 focus:ring-[#0B2345] focus:ring-offset-2 disabled:opacity-70 disabled:cursor-not-allowed"
            >
              {isLoading ? 'Resetting...' : 'Reset Password'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
