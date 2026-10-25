type BadgeVariant = 'draft' | 'published' | 'archived' | 'featured' | 'default';

const variantClasses: Record<BadgeVariant, string> = {
  draft: 'bg-amber-100 text-amber-800 border border-amber-200',
  published: 'bg-emerald-100 text-emerald-800 border border-emerald-200',
  archived: 'bg-gray-100 text-gray-500 border border-gray-200',
  featured: 'bg-violet-100 text-violet-800 border border-violet-200',
  default: 'bg-blue-100 text-blue-800 border border-blue-200',
};

interface BadgeProps {
  variant?: BadgeVariant;
  children: React.ReactNode;
  className?: string;
}

export function Badge({ variant = 'default', children, className = '' }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${variantClasses[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
