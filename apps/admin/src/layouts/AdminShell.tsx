import { useState, useRef, useEffect } from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { logoutUser } from '../features/auth/store/authSlice';
import { Permission, type PermissionType } from '@aurevia/shared-types';
import type { AppDispatch, RootState } from '@/store';

export type NavItem = {
  name: string;
  path: string;
  requiredPermission?: PermissionType;
};

export type NavGroup = {
  title: string;
  items: NavItem[];
};

export const ADMIN_NAV_GROUPS: readonly NavGroup[] = [
  {
    title: 'Overview',
    items: [
      { name: 'Dashboard', path: '/dashboard', requiredPermission: Permission.DASHBOARD_READ },
    ],
  },
  {
    title: 'Customer Inquiries',
    items: [
      { name: 'Trip Inquiries', path: '/inquiries', requiredPermission: Permission.LEADS_READ },
    ],
  },
  {
    title: 'Travel Inventory',
    items: [
      { name: 'Destinations', path: '/destinations', requiredPermission: Permission.DESTINATIONS_READ },
      { name: 'Places', path: '/places', requiredPermission: Permission.PLACES_READ },
      { name: 'Hotels', path: '/hotels', requiredPermission: Permission.ACCOMMODATIONS_READ },
    ],
  },
  {
    title: 'Management',
    items: [
      { name: 'Employees', path: '/employees', requiredPermission: Permission.USERS_READ },
      { name: 'Roles & Permissions', path: '/roles', requiredPermission: Permission.USERS_READ },
    ],
  },
];

export function getHeaderTitle(pathname: string): string {
  if (pathname === '/dashboard') return 'Overview';
  if (pathname.startsWith('/inquiries')) return 'Trip Inquiries';
  if (pathname.startsWith('/destinations')) return 'Destinations';
  if (pathname.startsWith('/places')) return 'Places';
  if (pathname.startsWith('/hotels')) return 'Hotels';
  if (pathname.startsWith('/employees')) return 'Employees';
  if (pathname.startsWith('/roles')) return 'Roles & Permissions';
  return 'Aurevia Admin';
}

export function AdminShell() {
  const dispatch = useDispatch<AppDispatch>();
  const user = useSelector((state: RootState) => state.auth.user);
  const location = useLocation();
  
  const [isSidebarOpen, setSidebarOpen] = useState(false);
  const [isProfileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  const handleLogout = () => {
    dispatch(logoutUser());
  };

  useEffect(() => {
    // Close profile dropdown on outside click
    function handleClickOutside(event: MouseEvent) {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setProfileOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Close sidebar on navigation (mobile)
  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  const navGroups = ADMIN_NAV_GROUPS;

  const hasPermission = (perm?: PermissionType) => {
    if (!perm) return true;
    if (user?.role === 'super_admin') return true;
    return user?.permissions?.includes(perm) ?? false;
  };

  const getInitials = () => {
    if (!user) return 'A';
    return `${user.firstName?.charAt(0) || ''}${user.lastName?.charAt(0) || ''}`.toUpperCase();
  };

  const roleDisplay = user?.designation || (user?.role?.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' '));
  const departmentDisplay = user?.department ? ` · ${user.department}` : '';

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 text-slate-900">
      
      {/* Mobile sidebar backdrop */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 z-40 bg-slate-900/80 backdrop-blur-sm md:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar Navigation */}
      <aside 
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#0B2345] transform transition-transform duration-200 ease-in-out md:relative md:translate-x-0 flex flex-col ${
          isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 flex-shrink-0 items-center justify-between px-6 bg-[#081831]">
          <div className="flex items-center gap-2">
            <div className="h-6 w-6 rounded bg-[#D4AF37] flex items-center justify-center">
              <span className="text-sm font-bold text-[#0B2345] leading-none">A</span>
            </div>
            <span className="text-lg font-semibold tracking-wider text-white uppercase">
              Aurevia
            </span>
          </div>
          <button 
            className="md:hidden text-slate-400 hover:text-white"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
          >
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        
        <div className="flex-1 overflow-y-auto py-6 px-4 scrollbar-thin scrollbar-thumb-slate-700">
          <nav className="space-y-8">
            {navGroups.map((group) => {
              const visibleItems = group.items.filter(item => hasPermission(item.requiredPermission));
              if (visibleItems.length === 0) return null;

              return (
                <div key={group.title}>
                  <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-widest text-slate-400">
                    {group.title}
                  </p>
                  <div className="space-y-1">
                    {visibleItems.map((item) => {
                      const isActive = location.pathname.startsWith(item.path);
                      return (
                        <Link
                          key={item.name}
                          to={item.path}
                          className={`group flex items-center rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                            isActive
                              ? 'bg-white/10 text-white'
                              : 'text-slate-300 hover:bg-white/5 hover:text-white'
                          }`}
                          aria-current={isActive ? 'page' : undefined}
                        >
                          {item.name}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </nav>
        </div>
        
        {/* Sidebar Footer User Info (Mobile fallback / Optional) */}
        <div className="border-t border-white/10 p-4 md:hidden">
           <div className="flex items-center gap-3">
             <div className="h-8 w-8 rounded-full bg-[#D4AF37] flex items-center justify-center text-[#0B2345] font-bold text-sm">
               {getInitials()}
             </div>
             <div className="flex flex-col truncate text-white text-sm">
               <span className="font-medium truncate">{user?.firstName} {user?.lastName}</span>
               <span className="text-xs text-slate-400 truncate">{roleDisplay}</span>
             </div>
           </div>
           <button
             onClick={handleLogout}
             className="mt-4 w-full rounded border border-white/20 px-3 py-2 text-sm font-medium text-slate-300 hover:bg-white/5 hover:text-white transition-colors"
           >
             Sign Out
           </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col min-w-0">
        
        {/* Top Header */}
        <header className="flex h-16 flex-shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-8 z-10 shadow-sm">
          <div className="flex items-center">
            <button
              className="mr-4 text-slate-500 hover:text-slate-700 md:hidden focus:outline-none focus:ring-2 focus:ring-[#0B2345] rounded-md p-1"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open sidebar"
            >
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <h1 className="text-lg font-semibold text-slate-900 hidden sm:block truncate">
              {getHeaderTitle(location.pathname)}
            </h1>
          </div>
          
          <div className="flex items-center gap-4">
            {/* Profile Dropdown */}
            <div className="relative" ref={profileRef}>
              <button
                className="flex items-center gap-2 rounded-full py-1 pr-1 pl-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#D4AF37] focus:ring-offset-2 transition-colors hover:bg-slate-50"
                onClick={() => setProfileOpen(!isProfileOpen)}
                aria-expanded={isProfileOpen}
                aria-haspopup="true"
              >
                <span className="hidden md:block font-medium text-slate-700">
                  {user?.firstName} {user?.lastName}
                </span>
                <div className="h-8 w-8 rounded-full bg-[#0B2345] flex items-center justify-center text-white font-bold text-xs">
                  {getInitials()}
                </div>
              </button>

              {isProfileOpen && (
                <div className="absolute right-0 mt-2 w-64 origin-top-right rounded-lg bg-white shadow-lg ring-1 ring-black ring-opacity-5 focus:outline-none z-50">
                  <div className="border-b border-slate-100 p-4">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {user?.firstName} {user?.lastName}
                    </p>
                    <p className="text-xs text-slate-500 truncate mt-0.5">
                      {user?.email}
                    </p>
                    <div className="mt-2 inline-flex items-center rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600">
                      {roleDisplay}{departmentDisplay}
                    </div>
                  </div>
                  <div className="py-1">
                    <Link
                      to="/roles"
                      className="block px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 hover:text-slate-900"
                      onClick={() => setProfileOpen(false)}
                    >
                      View Permissions
                    </Link>
                  </div>
                  <div className="border-t border-slate-100 py-1">
                    <button
                      onClick={() => {
                        setProfileOpen(false);
                        handleLogout();
                      }}
                      className="block w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50"
                    >
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-y-auto bg-slate-50 relative outline-none" tabIndex={-1}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
