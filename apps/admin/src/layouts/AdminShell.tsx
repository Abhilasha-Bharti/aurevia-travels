import { Fragment, useEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  Building2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  KeyRound,
  Landmark,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  MessageSquare,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { Permission } from '@aurevia/shared-types';
import { logoutUser } from '@/features/auth/store/authSlice';
import type { AppDispatch, RootState } from '@/store';
import { RoleBadge } from '@/components/common/RoleBadge';
import { formatRoleDisplay, hasPermission } from '@/lib/permissions';
import {
  getBreadcrumbs,
  getHeaderTitle,
  getVisibleNavGroups,
  NAV_ICON_MAP,
  type NavIconKey,
} from './navigation';

function NavIcon({ iconKey, className }: { iconKey: NavIconKey; className?: string }) {
  switch (iconKey) {
    case 'dashboard':
      return <LayoutDashboard className={className} aria-hidden="true" />;
    case 'inquiries':
      return <MessageSquare className={className} aria-hidden="true" />;
    case 'destinations':
      return <MapPin className={className} aria-hidden="true" />;
    case 'places':
      return <Landmark className={className} aria-hidden="true" />;
    case 'hotels':
      return <Building2 className={className} aria-hidden="true" />;
    case 'employees':
      return <Users className={className} aria-hidden="true" />;
    case 'roles':
      return <ShieldCheck className={className} aria-hidden="true" />;
  }
}

const DARK_SURFACE_FOCUS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-primary';

const LIGHT_SURFACE_FOCUS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-white';

export function AdminShell() {
  const dispatch = useDispatch<AppDispatch>();
  const user = useSelector((state: RootState) => state.auth.user);
  const location = useLocation();

  const [isSidebarOpen, setSidebarOpen] = useState(false);
  const [isCollapsed, setCollapsed] = useState(false);
  const [isProfileOpen, setProfileOpen] = useState(false);
  const [prevPathname, setPrevPathname] = useState(location.pathname);
  const [collapsedTooltip, setCollapsedTooltip] = useState<{ label: string; top: number } | null>(
    null,
  );

  const profileRef = useRef<HTMLDivElement>(null);
  const profileTriggerRef = useRef<HTMLButtonElement>(null);
  const mobileMenuTriggerRef = useRef<HTMLButtonElement>(null);
  const drawerCloseRef = useRef<HTMLButtonElement>(null);
  const mainWrapperRef = useRef<HTMLDivElement>(null);
  const mainContentRef = useRef<HTMLElement>(null);
  const wasClosedByDesktopResizeRef = useRef(false);

  // Close transient overlays cleanly on route navigation without useEffect setState cascades
  if (prevPathname !== location.pathname) {
    setPrevPathname(location.pathname);
    if (isSidebarOpen) setSidebarOpen(false);
    if (isProfileOpen) setProfileOpen(false);
    if (collapsedTooltip) setCollapsedTooltip(null);
  }

  // Close profile dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setProfileOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Close active mobile drawer or profile menu on Escape and restore focus
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      if (isProfileOpen) {
        setProfileOpen(false);
        profileTriggerRef.current?.focus();
        return;
      }
      if (isSidebarOpen) {
        setSidebarOpen(false);
        mobileMenuTriggerRef.current?.focus();
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isSidebarOpen, isProfileOpen]);

  // Close mobile drawer automatically when viewport crosses into desktop breakpoint (>= 1024px)
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }

    const desktopMediaQuery = window.matchMedia('(min-width: 1024px)');
    const handleViewportChange = (event: { matches: boolean }) => {
      if (event.matches) {
        wasClosedByDesktopResizeRef.current = true;
        setSidebarOpen(false);
      }
    };

    if (typeof desktopMediaQuery.addEventListener === 'function') {
      desktopMediaQuery.addEventListener('change', handleViewportChange);
      return () => {
        desktopMediaQuery.removeEventListener('change', handleViewportChange);
      };
    }

    if (typeof desktopMediaQuery.addListener === 'function') {
      desktopMediaQuery.addListener(handleViewportChange);
      return () => {
        desktopMediaQuery.removeListener(handleViewportChange);
      };
    }

    return undefined;
  }, []);

  // Prevent background interaction and manage keyboard focus when the mobile drawer opens/closes
  useEffect(() => {
    const wrapper = mainWrapperRef.current as (HTMLDivElement & { inert: boolean }) | null;
    if (wrapper) {
      wrapper.inert = isSidebarOpen;
    }
    if (isSidebarOpen) {
      wasClosedByDesktopResizeRef.current = false;
      drawerCloseRef.current?.focus();
    } else if (wasClosedByDesktopResizeRef.current) {
      wasClosedByDesktopResizeRef.current = false;
      if (document.activeElement === drawerCloseRef.current) {
        mainContentRef.current?.focus();
      }
    }
    return () => {
      if (wrapper) {
        wrapper.inert = false;
      }
    };
  }, [isSidebarOpen]);

  const handleLogout = () => {
    setProfileOpen(false);
    setSidebarOpen(false);
    dispatch(logoutUser());
  };

  const visibleNavGroups = getVisibleNavGroups(user);
  const headerTitle = getHeaderTitle(location.pathname);
  const breadcrumbs = getBreadcrumbs(location.pathname);
  const canViewRoles = hasPermission(user, Permission.USERS_READ);

  const initials = user
    ? `${user.firstName?.charAt(0) || ''}${user.lastName?.charAt(0) || ''}`.toUpperCase() || 'A'
    : 'A';

  const roleDisplay = formatRoleDisplay(user);
  const departmentDisplay = user?.department ? ` · ${user.department}` : '';

  const showCollapsedTooltip = (label: string, element: HTMLElement) => {
    if (!isCollapsed) return;
    const rect = element.getBoundingClientRect();
    setCollapsedTooltip({
      label,
      top: rect.top + rect.height / 2,
    });
  };

  const hideCollapsedTooltip = () => {
    if (collapsedTooltip) setCollapsedTooltip(null);
  };

  return (
    <div className="flex h-screen overflow-hidden bg-ivory text-slate-900">
      {/* Mobile / Tablet Drawer Backdrop (< 1024px) */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 z-backdrop bg-primary-900/65 backdrop-blur-xs lg:hidden"
          onClick={() => {
            setSidebarOpen(false);
            mobileMenuTriggerRef.current?.focus();
          }}
          aria-hidden="true"
        />
      )}

      {/* Sidebar Navigation (Drawer below lg, collapsible rail on lg+) */}
      <aside
        id="admin-navigation-drawer"
        aria-label="Admin sidebar navigation"
        className={`fixed inset-y-0 left-0 z-sidebar flex flex-col border-r border-white/10 bg-primary text-white transition-all duration-200 ease-out lg:relative lg:translate-x-0 ${isSidebarOpen ? 'translate-x-0 shadow-lg' : '-translate-x-full'
          } ${isCollapsed ? 'w-64 lg:w-[76px]' : 'w-64'}`}
      >
        {/* Brand Header & Collapse/Close Controls */}
        <div
          className={`flex h-16 flex-shrink-0 items-center border-b border-white/10 bg-primary-900/60 ${isCollapsed ? 'justify-between px-4 lg:justify-center lg:px-2' : 'justify-between px-4 sm:px-5'
            }`}
        >
          <Link
            to="/dashboard"
            onClick={() => setSidebarOpen(false)}
            onMouseEnter={(e) => showCollapsedTooltip('Aurevia Admin', e.currentTarget)}
            onMouseLeave={hideCollapsedTooltip}
            onFocus={(e) => showCollapsedTooltip('Aurevia Admin', e.currentTarget)}
            onBlur={hideCollapsedTooltip}
            className={`flex items-center gap-2.5 rounded-lg p-1 ${DARK_SURFACE_FOCUS}`}
            aria-label="Aurevia Admin Overview"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent shadow-xs">
              <span className="font-heading text-base font-bold leading-none text-primary">A</span>
            </div>
            <div className={`flex flex-col ${isCollapsed ? 'lg:hidden' : ''}`}>
              <span className="font-display text-sm font-semibold tracking-[0.18em] text-white uppercase">
                Aurevia
              </span>
              <span className="text-[10px] font-medium tracking-wider text-accent-200 uppercase">
                Concierge Ops
              </span>
            </div>
          </Link>

          {/* Mobile/Tablet Close Button */}
          <button
            ref={drawerCloseRef}
            type="button"
            className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-slate-300 transition-colors hover:bg-white/10 hover:text-white lg:hidden ${DARK_SURFACE_FOCUS}`}
            onClick={() => {
              setSidebarOpen(false);
              mobileMenuTriggerRef.current?.focus();
            }}
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>

          {/* Desktop Expand/Collapse Toggle */}
          {!isCollapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-expanded={!isCollapsed}
              aria-label="Collapse sidebar navigation"
              className={`hidden h-8 w-8 items-center justify-center rounded-md text-slate-300 transition-colors hover:bg-white/10 hover:text-white lg:inline-flex ${DARK_SURFACE_FOCUS}`}
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Navigation Groups */}
        <div className="flex-1 overflow-y-auto px-3 py-5">
          {isCollapsed && (
            <div className="mb-4 hidden justify-center lg:flex">
              <button
                type="button"
                onClick={() => {
                  setCollapsed(false);
                  setCollapsedTooltip(null);
                }}
                onMouseEnter={(e) => showCollapsedTooltip('Expand sidebar', e.currentTarget)}
                onMouseLeave={hideCollapsedTooltip}
                onFocus={(e) => showCollapsedTooltip('Expand sidebar', e.currentTarget)}
                onBlur={hideCollapsedTooltip}
                aria-expanded={!isCollapsed}
                aria-label="Expand sidebar navigation"
                className={`inline-flex h-9 w-11 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-slate-200 transition-colors hover:bg-white/10 hover:text-white ${DARK_SURFACE_FOCUS}`}
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}

          <nav aria-label="Primary workspace navigation" className="space-y-6">
            {visibleNavGroups.map((group) => (
              <div key={group.title}>
                <p
                  className={`mb-2 px-3 text-[11px] font-semibold uppercase tracking-widest text-slate-300/80 ${isCollapsed ? 'lg:sr-only' : ''
                    }`}
                >
                  {group.title}
                </p>
                {isCollapsed && (
                  <div className="mx-3 mb-2 hidden border-t border-white/10 lg:block" aria-hidden="true" />
                )}
                <div className="space-y-1">
                  {group.items.map((item) => {
                    const isActive =
                      item.path === '/dashboard'
                        ? location.pathname === '/dashboard'
                        : location.pathname.startsWith(item.path);
                    const iconKey = NAV_ICON_MAP[item.path] || 'dashboard';

                    return (
                      <Link
                        key={item.path}
                        to={item.path}
                        onClick={() => setSidebarOpen(false)}
                        onMouseEnter={(e) => showCollapsedTooltip(item.name, e.currentTarget)}
                        onMouseLeave={hideCollapsedTooltip}
                        onFocus={(e) => showCollapsedTooltip(item.name, e.currentTarget)}
                        onBlur={hideCollapsedTooltip}
                        title={isCollapsed ? item.name : undefined}
                        aria-label={item.name}
                        aria-current={isActive ? 'page' : undefined}
                        className={`group relative flex min-h-[44px] items-center rounded-lg text-sm font-medium transition-colors duration-fast ${isCollapsed ? 'gap-3 px-3 lg:justify-center lg:px-0' : 'gap-3 px-3'
                          } ${isActive
                            ? 'bg-white/15 text-white shadow-2xs'
                            : 'text-slate-200 hover:bg-white/10 hover:text-white'
                          } ${DARK_SURFACE_FOCUS}`}
                      >
                        {isActive && (
                          <span
                            className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-accent"
                            aria-hidden="true"
                          />
                        )}
                        <NavIcon
                          iconKey={iconKey}
                          className={`h-4 w-4 shrink-0 transition-colors ${isActive ? 'text-accent' : 'text-slate-300 group-hover:text-white'
                            }`}
                        />
                        <span className={`truncate ${isCollapsed ? 'lg:sr-only' : ''}`}>
                          {item.name}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </div>

        {/* Sidebar Footer (Account quick card on mobile drawer / desktop expanded) */}
        <div className="border-t border-white/10 bg-primary-900/40 p-3.5">
          <div className={`flex items-center gap-3 ${isCollapsed ? 'lg:justify-center' : ''}`}>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-bold text-primary">
              {initials}
            </div>
            <div className={`min-w-0 flex-1 ${isCollapsed ? 'lg:hidden' : ''}`}>
              <p className="truncate text-sm font-medium text-white">
                {user?.firstName} {user?.lastName}
              </p>
              <p className="truncate text-xs text-slate-300">{roleDisplay}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className={`mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-white/20 px-3 py-2 text-sm font-medium text-slate-200 transition-colors hover:bg-white/10 hover:text-white lg:hidden ${DARK_SURFACE_FOCUS}`}
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Fixed Tooltip Overlay for Collapsed Desktop Rail (immune to sidebar scroll clipping) */}
      {isCollapsed && collapsedTooltip && (
        <div
          role="tooltip"
          style={{ top: collapsedTooltip.top }}
          className="pointer-events-none fixed left-[84px] z-popover hidden -translate-y-1/2 whitespace-nowrap rounded-md border border-white/15 bg-primary-900 px-2.5 py-1.5 text-xs font-medium text-white shadow-md lg:block"
        >
          {collapsedTooltip.label}
        </div>
      )}

      {/* Main Content Area */}
      <div
        ref={mainWrapperRef}
        aria-hidden={isSidebarOpen || undefined}
        className="flex min-w-0 flex-1 flex-col"
      >
        {/* Top Header */}
        <header className="z-header flex min-h-[64px] flex-shrink-0 items-center justify-between gap-3 border-b border-ivory-border bg-white px-3 py-2 sm:px-6 lg:px-8">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
            <button
              ref={mobileMenuTriggerRef}
              type="button"
              className={`inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg text-slate-700 transition-colors hover:bg-slate-100 hover:text-primary lg:hidden ${LIGHT_SURFACE_FOCUS}`}
              onClick={() => setSidebarOpen(true)}
              aria-expanded={isSidebarOpen}
              aria-controls="admin-navigation-drawer"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>

            <div className="min-w-0 flex-1">
              <nav aria-label="Breadcrumb" className="hidden items-center gap-1.5 text-xs text-slate-600 sm:flex">
                {breadcrumbs.map((crumb, index) => {
                  const isLast = index === breadcrumbs.length - 1;
                  return (
                    <Fragment key={`${crumb.label}-${index}`}>
                      {index > 0 && (
                        <ChevronRight className="h-3 w-3 shrink-0 text-slate-400" aria-hidden="true" />
                      )}
                      {crumb.path && !isLast ? (
                        <Link
                          to={crumb.path}
                          className={`truncate rounded px-1 py-0.5 font-medium text-slate-600 transition-colors hover:text-primary ${LIGHT_SURFACE_FOCUS}`}
                        >
                          {crumb.label}
                        </Link>
                      ) : (
                        <span
                          className={`truncate ${isLast ? 'font-medium text-primary' : 'text-slate-500'}`}
                          aria-current={isLast ? 'location' : undefined}
                        >
                          {crumb.label}
                        </span>
                      )}
                    </Fragment>
                  );
                })}
              </nav>
              <h1 className="truncate font-display text-base font-semibold text-slate-900 sm:text-lg">
                {headerTitle}
              </h1>
            </div>
          </div>

          {/* Profile / Account Menu */}
          <div className="relative shrink-0" ref={profileRef}>
            <button
              ref={profileTriggerRef}
              type="button"
              className={`inline-flex min-h-[44px] items-center gap-2.5 rounded-full border border-transparent py-1 pr-2 pl-2 text-sm transition-colors hover:border-ivory-border hover:bg-ivory ${LIGHT_SURFACE_FOCUS}`}
              onClick={() => setProfileOpen((open) => !open)}
              aria-expanded={isProfileOpen}
              aria-haspopup="menu"
              aria-label={`Account menu for ${user?.firstName || 'Admin'} ${user?.lastName || ''}`.trim()}
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-accent ring-1 ring-accent/40">
                {initials}
              </div>
              <div className="hidden text-left md:block">
                <p className="max-w-[140px] truncate text-sm font-medium leading-tight text-slate-800">
                  {user?.firstName} {user?.lastName}
                </p>
                <p className="max-w-[140px] truncate text-[11px] leading-tight text-slate-600">
                  {roleDisplay}
                </p>
              </div>
              <ChevronDown
                className={`hidden h-4 w-4 text-slate-500 transition-transform duration-fast sm:block ${isProfileOpen ? 'rotate-180' : ''
                  }`}
                aria-hidden="true"
              />
            </button>

            {isProfileOpen && (
              <div
                role="menu"
                aria-label="User profile menu"
                className="absolute right-0 z-popover mt-2 w-72 max-w-[calc(100vw-1.5rem)] origin-top-right rounded-xl border border-ivory-border bg-white shadow-lg focus:outline-none"
              >
                <div className="border-b border-ivory-border p-4">
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {user?.firstName} {user?.lastName}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-slate-600">{user?.email}</p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    {user?.role && <RoleBadge role={user.role} />}
                    {departmentDisplay && (
                      <span className="text-xs text-slate-600">{departmentDisplay.replace(/^ · /, '')}</span>
                    )}
                  </div>
                </div>

                <div className="py-1.5">
                  <Link
                    to="/account/change-password"
                    role="menuitem"
                    className={`flex min-h-[40px] items-center gap-2.5 px-4 py-2 text-sm text-slate-700 transition-colors hover:bg-ivory hover:text-primary ${LIGHT_SURFACE_FOCUS}`}
                    onClick={() => setProfileOpen(false)}
                  >
                    <KeyRound className="h-4 w-4 text-slate-500" aria-hidden="true" />
                    <span>Change Password</span>
                  </Link>
                  {canViewRoles && (
                    <Link
                      to="/roles"
                      role="menuitem"
                      className={`flex min-h-[40px] items-center gap-2.5 px-4 py-2 text-sm text-slate-700 transition-colors hover:bg-ivory hover:text-primary ${LIGHT_SURFACE_FOCUS}`}
                      onClick={() => setProfileOpen(false)}
                    >
                      <ShieldCheck className="h-4 w-4 text-slate-500" aria-hidden="true" />
                      <span>Roles & Permissions</span>
                    </Link>
                  )}
                </div>

                <div className="border-t border-ivory-border py-1.5">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleLogout}
                    className={`flex min-h-[40px] w-full items-center gap-2.5 px-4 py-2 text-left text-sm font-medium text-rose-700 transition-colors hover:bg-rose-50 ${LIGHT_SURFACE_FOCUS}`}
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </header>

        {/* Main Scroll Container */}
        <main
          ref={mainContentRef}
          className="relative flex-1 overflow-y-auto bg-ivory outline-none"
          tabIndex={-1}
        >
          <Outlet />
        </main>
      </div>
    </div>
  );
}
