import { Link } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { useSelector } from 'react-redux';
import type { PermissionType } from '@aurevia/shared-types';
import type { RootState } from '@/store';
import { Badge, Card, CardContent } from '@/components/ui';
import { buttonVariants } from '@/components/ui/button-styles';
import { formatRoleDisplay } from '@/lib/permissions';
import { getVisibleNavGroups } from '@/layouts/navigation';

interface UnauthorizedPageProps {
  requiredPermission?: PermissionType;
}

/**
 * Branded access-denied state displayed when an authenticated internal staff user
 * navigates directly to a route outside their assigned RBAC permissions.
 */
export function UnauthorizedPage({ requiredPermission }: UnauthorizedPageProps) {
  const user = useSelector((state: RootState) => state.auth.user);
  const visibleGroups = getVisibleNavGroups(user);
  const fallbackPath = visibleGroups[0]?.items[0]?.path || '/dashboard';
  const fallbackLabel = visibleGroups[0]?.items[0]?.name || 'Workspace Overview';

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-2xl items-center justify-center px-4 py-12 sm:px-6">
      <Card elevation="md" className="w-full overflow-hidden">
        <div className="h-1.5 w-full bg-gradient-to-r from-primary via-accent to-primary" />
        <CardContent className="p-6 text-center sm:p-10">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-700 ring-1 ring-rose-200">
            <ShieldAlert className="h-7 w-7" aria-hidden="true" />
          </div>

          <Badge variant="error" className="mb-3">
            Access Restricted
          </Badge>

          <h2 className="aurevia-page-title text-slate-900">
            Insufficient Role Permissions
          </h2>

          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-slate-600">
            Your current role
            {user ? (
              <>
                {' '}
                (<span className="font-semibold text-slate-800">{formatRoleDisplay(user)}</span>)
              </>
            ) : null}{' '}
            does not include access to this section of the Aurevia Travels operations portal.
          </p>

          {requiredPermission && (
            <div className="mt-4 inline-flex items-center rounded-lg border border-ivory-border bg-ivory px-3 py-1.5 text-xs text-slate-600">
              <span>Required capability:</span>
              <code className="ml-1.5 font-mono font-semibold text-primary">
                {requiredPermission}
              </code>
            </div>
          )}

          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              to={fallbackPath}
              className={buttonVariants({
                variant: 'primary',
                size: 'lg',
                fullWidth: true,
                className: 'sm:w-auto',
              })}
            >
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Return to {fallbackLabel}</span>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
