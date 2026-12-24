import { Fragment, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import { Badge } from '@/components/ui';

export interface PageBreadcrumb {
  label: string;
  to?: string;
}

export interface ModulePageHeaderProps {
  eyebrow?: string;
  title: string;
  description?: string;
  countLabel?: string;
  breadcrumbs?: readonly PageBreadcrumb[];
  backLink?: {
    to: string;
    label: string;
    onClick?: (e: React.MouseEvent<HTMLAnchorElement>) => void;
  };
  actions?: ReactNode;
}

/**
 * Editorial page header aligning list and form screens to the Aurevia Design System.
 */
export function ModulePageHeader({
  eyebrow,
  title,
  description,
  countLabel,
  breadcrumbs,
  backLink,
  actions,
}: ModulePageHeaderProps) {
  return (
    <div className="border-b border-ivory-border bg-white">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {(breadcrumbs?.length || backLink) && (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            {breadcrumbs && breadcrumbs.length > 0 && (
              <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-xs">
                {breadcrumbs.map((crumb, index) => {
                  const isLast = index === breadcrumbs.length - 1;
                  return (
                    <Fragment key={`${crumb.label}-${index}`}>
                      {index > 0 && (
                        <ChevronRight
                          className="h-3.5 w-3.5 shrink-0 text-slate-400"
                          aria-hidden="true"
                        />
                      )}
                      {crumb.to && !isLast ? (
                        <Link
                          to={crumb.to}
                          className="rounded px-1 py-0.5 font-medium text-slate-600 transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                          {crumb.label}
                        </Link>
                      ) : (
                        <span
                          aria-current={isLast ? 'page' : undefined}
                          className={`px-1 py-0.5 ${
                            isLast ? 'font-semibold text-primary' : 'font-medium text-slate-600'
                          }`}
                        >
                          {crumb.label}
                        </span>
                      )}
                    </Fragment>
                  );
                })}
              </nav>
            )}

            {backLink && (
              <Link
                to={backLink.to}
                onClick={backLink.onClick}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-1 text-xs font-semibold text-primary transition-colors hover:text-primary-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              >
                <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{backLink.label}</span>
              </Link>
            )}
          </div>
        )}

        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            {eyebrow && (
              <p className="text-xs font-semibold uppercase tracking-widest text-accent-text">
                {eyebrow}
              </p>
            )}
            <div className="mt-1 flex flex-wrap items-center gap-3">
              <h2 className="aurevia-page-title text-slate-900">{title}</h2>
              {countLabel && (
                <Badge variant="brand" className="font-display">
                  {countLabel}
                </Badge>
              )}
            </div>
            {description && (
              <p className="mt-1.5 max-w-2xl text-sm text-slate-600">{description}</p>
            )}
          </div>

          {actions && (
            <div className="flex flex-wrap items-center gap-2.5 sm:shrink-0">{actions}</div>
          )}
        </div>
      </div>
    </div>
  );
}
