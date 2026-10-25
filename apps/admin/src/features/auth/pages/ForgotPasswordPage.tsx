import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { forgotPasswordSchema } from '@aurevia/validation';
import { authApi } from '../api/auth.api';

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    const result = forgotPasswordSchema.safeParse({ email });
    if (!result.success) {
      setError(result.error.errors[0].message);
      return;
    }

    try {
      setIsLoading(true);
      await authApi.forgotPassword({ email });
      setSuccess(true);
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to request password reset');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-50 items-center justify-center p-4">
      <div className="w-full max-w-md bg-white p-8 rounded-lg shadow-sm border border-slate-200">
        <div className="mb-8 text-center">
          <h2 className="text-2xl font-bold text-slate-900">Forgot Password</h2>
          <p className="mt-2 text-sm text-slate-500">
            Enter your email to receive a password reset link.
          </p>
        </div>

        {success ? (
          <div className="text-center">
            <div className="rounded border border-emerald-200 bg-emerald-50 p-4 mb-6">
              <p className="text-sm font-medium text-emerald-800">
                If an account exists for this email, password reset instructions have been sent.
              </p>
            </div>
            <button
              onClick={() => navigate('/login')}
              className="text-sm font-medium text-[#0B2345] hover:text-[#081831]"
            >
              Return to login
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
              <label htmlFor="email" className="block text-sm font-medium text-slate-700">
                Email Address
              </label>
              <input
                id="email"
                type="email"
                required
                className="mt-1.5 block w-full rounded-md border border-slate-300 px-4 py-2.5 text-slate-900 placeholder:text-slate-500 focus:border-[#0B2345] focus:outline-none focus:ring-1 focus:ring-[#0B2345] sm:text-sm"
                placeholder="name@aurevia.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isLoading}
              />
            </div>

            <div className="flex flex-col gap-4">
              <button
                type="submit"
                disabled={isLoading}
                className="flex w-full justify-center items-center rounded-md bg-[#0B2345] px-4 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-[#081831] focus:outline-none focus:ring-2 focus:ring-[#0B2345] focus:ring-offset-2 disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {isLoading ? 'Sending...' : 'Send Reset Link'}
              </button>
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="text-sm font-medium text-slate-500 hover:text-slate-700"
              >
                Back to login
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
