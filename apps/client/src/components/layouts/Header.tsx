import { useState, useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import { Menu, X, User, LogOut, ChevronDown, Search } from 'lucide-react';
import { Button } from '../ui/Button';
import { logoutUser } from '@/features/auth/store/authSlice';
import type { AppDispatch, RootState } from '@/store';

const NAV_LINKS = [
  { label: 'Home', href: '/' },
  { label: 'Explore', href: '/destinations' },
  { label: 'Packages', href: '/#packages' },
  { label: 'Experiences', href: '/#experiences' },
  { label: 'Stay & Transport', href: '/#services' },
  { label: 'About', href: '/#concierge' },
];

export function Header() {
  const dispatch = useDispatch<AppDispatch>();
  const { user, isAuthenticated } = useSelector((state: RootState) => state.auth);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const location = useLocation();

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 24);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setUserMenuOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setUserMenuOpen(false);
        setMobileMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  useEffect(() => {
    setUserMenuOpen(false);
    setMobileMenuOpen(false);
  }, [location.pathname, location.hash]);

  const isNavLinkActive = (href: string) => {
    if (href === '/') return location.pathname === '/' && !location.hash;
    if (href === '/destinations') return location.pathname.startsWith('/destinations');
    if (href.startsWith('/#')) return location.pathname === '/' && location.hash === href.slice(1);
    return false;
  };

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 w-full transition-all duration-300 ${
        scrolled
          ? 'bg-[#0B2345]/95 backdrop-blur-md border-b border-white/10 shadow-[0_8px_30px_rgba(5,17,36,0.35)] py-2'
          : 'bg-gradient-to-b from-[#051124]/90 via-[#051124]/55 to-transparent border-b border-transparent py-3 sm:py-4'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Brand Logo */}
        <Link
          to="/"
          className="flex flex-shrink-0 items-center gap-2 transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] rounded"
        >
          <span className="font-heading text-xl sm:text-2xl font-bold tracking-tight text-white drop-shadow-md">
            Aurevia<span className="text-accent">Travels</span>
          </span>
        </Link>

        {/* Desktop Navigation */}
        <nav className="hidden lg:flex items-center gap-4 xl:gap-7" aria-label="Primary Navigation">
          {NAV_LINKS.map((link) => {
            const active = isNavLinkActive(link.href);

            return (
              <Link
                key={link.label}
                to={link.href}
                className={`relative whitespace-nowrap text-xs xl:text-sm font-medium tracking-wide transition-colors hover:text-white drop-shadow-md py-2 ${
                  active ? 'text-white' : 'text-white/85'
                }`}
              >
                {link.label}
                {active && (
                  <span className="absolute bottom-0 left-0 w-full h-[2px] bg-[#D4AF37]" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Desktop Utility Actions */}
        <div className="hidden lg:flex flex-shrink-0 items-center gap-2.5 xl:gap-3.5">
          <Link
            to="/destinations"
            aria-label="Search destinations"
            title="Search destinations"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white/85 transition-colors hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
          </Link>

          {isAuthenticated && user ? (
            <div className="relative" ref={userMenuRef}>
              <button
                type="button"
                onClick={() => setUserMenuOpen((prev) => !prev)}
                className="flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
                aria-expanded={userMenuOpen}
                aria-haspopup="menu"
                aria-label="User account menu"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#D4AF37] text-xs font-bold text-[#0B2345]">
                  {user.firstName ? (
                    user.firstName.charAt(0).toUpperCase()
                  ) : (
                    <User className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </span>
                <span className="max-w-[110px] truncate">{user.firstName || 'Account'}</span>
                <ChevronDown
                  className={`h-4 w-4 text-white/70 transition-transform ${userMenuOpen ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>

              <AnimatePresence>
                {userMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 8, scale: 0.95 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 mt-2 w-56 rounded-md border border-white/15 bg-[#051124] p-2 text-white shadow-2xl backdrop-blur-lg z-50"
                    role="menu"
                    aria-orientation="vertical"
                  >
                    <div className="border-b border-white/10 px-3 py-2">
                      <p className="text-xs text-white/50">Signed in as</p>
                      <p className="truncate text-sm font-semibold text-white">
                        {user.firstName} {user.lastName}
                      </p>
                      <p className="truncate text-xs text-white/70">{user.email}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false);
                        dispatch(logoutUser());
                      }}
                      className="mt-1 flex w-full items-center gap-2 rounded px-3 py-2 text-left text-sm text-red-400 hover:bg-white/10 hover:text-red-300 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-red-400"
                      role="menuitem"
                    >
                      <LogOut className="h-4 w-4" aria-hidden="true" />
                      <span>Sign Out</span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <Link
                to="/auth/login"
                className="whitespace-nowrap text-xs xl:text-sm font-medium text-white/90 hover:text-white transition-colors py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] rounded"
              >
                Sign In
              </Link>
              <Link
                to="/auth/register"
                className="hidden xl:inline-block whitespace-nowrap text-xs xl:text-sm font-medium text-[#D4AF37] hover:text-[#f0cb5d] transition-colors py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] rounded"
              >
                Create Account
              </Link>
            </div>
          )}

          <span className="h-4 w-px bg-white/20" aria-hidden="true" />

          <Button
            asChild
            variant="default"
            className="whitespace-nowrap rounded-none bg-accent text-[#0B2345] hover:bg-white hover:text-[#0B2345] font-semibold tracking-wider text-xs uppercase px-4 xl:px-5 h-10 transition-all shadow-[0_4px_14px_0_rgba(212,175,55,0.2)]"
          >
            <Link to="/build-my-trip">Build My Trip</Link>
          </Button>
        </div>

        {/* Tablet/Mobile Quick Actions */}
        <div className="flex items-center gap-2 lg:hidden">
          <Link
            to="/destinations"
            aria-label="Search destinations"
            className="flex h-10 w-10 items-center justify-center rounded text-white/90 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
          >
            <Search className="h-5 w-5" aria-hidden="true" />
          </Link>
          <button
            type="button"
            className="flex items-center justify-center p-2 text-white drop-shadow-md rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open main menu"
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-navigation"
          >
            <Menu className="h-6 w-6" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Mobile & Tablet Navigation Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-50 bg-[#0B2345]/85 backdrop-blur-md lg:hidden"
              onClick={() => setMobileMenuOpen(false)}
            />
            <motion.div
              id="mobile-navigation"
              role="dialog"
              aria-modal="true"
              aria-label="Navigation Menu"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed inset-y-0 right-0 z-50 w-full max-w-xs border-l border-white/10 bg-[#051124] p-6 shadow-2xl lg:hidden flex flex-col"
            >
              <div className="flex items-center justify-between mb-6">
                <span className="font-heading text-xl font-bold text-white">
                  Aurevia<span className="text-[#D4AF37]">Travels</span>
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-2 text-white/60 hover:text-white rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
                  aria-label="Close menu"
                >
                  <X className="h-6 w-6" aria-hidden="true" />
                </button>
              </div>

              <div className="flex flex-col gap-3.5 flex-1 overflow-y-auto">
                {NAV_LINKS.map((link) => {
                  const active = isNavLinkActive(link.href);

                  return (
                    <Link
                      key={link.label}
                      to={link.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`text-base font-medium transition-colors border-b border-white/10 pb-2.5 ${
                        active ? 'text-[#D4AF37]' : 'text-white hover:text-[#D4AF37]'
                      }`}
                    >
                      {link.label}
                    </Link>
                  );
                })}

                {/* Mobile Account Section */}
                <div className="border-t border-white/10 pt-4 mt-2 flex flex-col gap-3">
                  <span className="text-xs font-semibold uppercase tracking-wider text-white/50">
                    Account
                  </span>
                  {isAuthenticated && user ? (
                    <div className="flex flex-col gap-3">
                      <div className="flex items-center gap-3 rounded bg-white/5 p-2.5 border border-white/10">
                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#D4AF37] text-sm font-bold text-[#0B2345]">
                          {user.firstName ? (
                            user.firstName.charAt(0).toUpperCase()
                          ) : (
                            <User className="h-4 w-4" aria-hidden="true" />
                          )}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-white">
                            {user.firstName} {user.lastName}
                          </p>
                          <p className="truncate text-xs text-white/60">{user.email}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setMobileMenuOpen(false);
                          dispatch(logoutUser());
                        }}
                        className="flex items-center gap-2 text-sm font-medium text-red-400 hover:text-red-300 py-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
                      >
                        <LogOut className="h-4 w-4" aria-hidden="true" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-3">
                      <Link
                        to="/auth/login"
                        onClick={() => setMobileMenuOpen(false)}
                        className="text-base font-medium text-white/90 hover:text-white transition-colors py-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
                      >
                        Sign In
                      </Link>
                      <Link
                        to="/auth/register"
                        onClick={() => setMobileMenuOpen(false)}
                        className="text-base font-medium text-[#D4AF37] hover:text-[#f0cb5d] transition-colors py-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
                      >
                        Create Account
                      </Link>
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-auto pt-5 border-t border-white/10">
                <Button
                  asChild
                  variant="default"
                  className="w-full rounded-none h-12 text-sm font-semibold uppercase tracking-widest bg-accent text-[#0B2345] hover:bg-white"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <Link to="/build-my-trip">Build My Trip</Link>
                </Button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </header>
  );
}
