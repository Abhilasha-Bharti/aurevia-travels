import { UserRoleType, ROLE_DISPLAY } from '@aurevia/shared-types';

interface RoleBadgeProps {
  role: UserRoleType;
  className?: string;
}

const roleColors: Record<UserRoleType, string> = {
  customer: 'bg-slate-100 text-slate-800',
  super_admin: 'bg-red-100 text-red-800',
  admin: 'bg-orange-100 text-orange-800',
  manager: 'bg-amber-100 text-amber-800',
  sales_executive: 'bg-green-100 text-green-800',
  travel_consultant: 'bg-emerald-100 text-emerald-800',
  operations_executive: 'bg-blue-100 text-blue-800',
  content_manager: 'bg-indigo-100 text-indigo-800',
  finance_manager: 'bg-violet-100 text-violet-800',
  support_executive: 'bg-cyan-100 text-cyan-800',
  partner_manager: 'bg-teal-100 text-teal-800',
  analyst: 'bg-fuchsia-100 text-fuchsia-800',
  viewer: 'bg-gray-100 text-gray-800',
};

export function RoleBadge({ role, className = '' }: RoleBadgeProps) {
  const colorClass = roleColors[role] || roleColors.customer;
  const label = ROLE_DISPLAY[role]?.label || role;

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${colorClass} ${className}`}
    >
      {label}
    </span>
  );
}
