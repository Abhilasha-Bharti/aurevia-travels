import { useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { Eye, EyeOff, KeyRound } from 'lucide-react';
import { changePasswordSchema } from '@aurevia/validation';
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
import type { AppDispatch } from '@/store';
import { authApi } from '../api/auth.api';
import { clearAuth } from '../store/authSlice';
import { PasswordRequirements } from '../components/PasswordRequirements';

export function ChangePasswordPage() {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isSubmittingRef = useRef(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmittingRef.current) return;

    setError(null);

    const parsed = changePasswordSchema.safeParse({
      currentPassword,
      newPassword,
      confirmNewPassword,
    });
    if (!parsed.success) {
      setError(parsed.error.errors[0]?.message || 'Please check the password fields');
      return;
    }

    try {
      isSubmittingRef.current = true;
      setIsLoading(true);
      await authApi.changePassword({
        currentPassword: parsed.data.currentPassword,
        newPassword: parsed.data.newPassword,
        confirmNewPassword: parsed.data.confirmNewPassword,
      });

      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');

      // Session revocation bumps tokenVersion and clears refresh cookies server-side.
      // Clear local memory/Redux auth immediately and prompt clean re-authentication.
      dispatch(clearAuth());
      navigate('/login', {
        replace: true,
        state: {
          notice: 'Your password has been updated. Please sign in again with your new password.',
        },
      });
    } catch (err) {
      setError(
        extractApiErrorMessage(err, 'Unable to update password right now. Please try again.'),
      );
    } finally {
      isSubmittingRef.current = false;
      setIsLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 sm:px-6 lg:px-8">
      <Card padding="lg">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <KeyRound className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <CardTitle>Change Password</CardTitle>
              <CardDescription>
                Updating your password invalidates all active sessions across devices and requires
                signing in again.
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent>
          <form className="space-y-5" onSubmit={handleSubmit} noValidate>
            {error && <Alert variant="error">{error}</Alert>}

            <Input
              id="current-password"
              name="currentPassword"
              type={showCurrentPassword ? 'text' : 'password'}
              label="Current Password"
              autoComplete="current-password"
              required
              placeholder="Enter current password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              disabled={isLoading}
              rightAddon={
                <button
                  type="button"
                  onClick={() => setShowCurrentPassword((prev) => !prev)}
                  aria-label={
                    showCurrentPassword ? 'Hide current password' : 'Show current password'
                  }
                  aria-pressed={showCurrentPassword}
                  className="rounded p-1 text-slate-500 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  {showCurrentPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              }
            />

            <Input
              id="new-password"
              name="newPassword"
              type={showNewPassword ? 'text' : 'password'}
              label="New Password"
              autoComplete="new-password"
              required
              placeholder="Enter new password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              disabled={isLoading}
              aria-describedby="change-password-requirements"
              rightAddon={
                <button
                  type="button"
                  onClick={() => setShowNewPassword((prev) => !prev)}
                  aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                  aria-pressed={showNewPassword}
                  className="rounded p-1 text-slate-500 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  {showNewPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              }
            />

            <PasswordRequirements id="change-password-requirements" password={newPassword} />

            <Input
              id="confirm-new-password"
              name="confirmNewPassword"
              type={showConfirmPassword ? 'text' : 'password'}
              label="Confirm New Password"
              autoComplete="new-password"
              required
              placeholder="Re-enter new password"
              value={confirmNewPassword}
              onChange={(e) => setConfirmNewPassword(e.target.value)}
              disabled={isLoading}
              rightAddon={
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  aria-label={
                    showConfirmPassword
                      ? 'Hide confirm new password'
                      : 'Show confirm new password'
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

            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-ivory-border pt-4">
              <Link
                to="/dashboard"
                className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                Cancel
              </Link>
              <Button
                type="submit"
                isLoading={isLoading}
                loadingText="Updating password..."
              >
                Update Password
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
