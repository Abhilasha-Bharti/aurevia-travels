import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Menu, X } from 'lucide-react';
import { Button } from '../ui/Button';

const NAV_LINKS = [
  { label: 'Destinations', href: '/destinations' },
  { label: 'Stays', isComingSoon: true },
  { label: 'Experiences', isComingSoon: true },
  { label: 'Packages', isComingSoon: true },
];

export function Header() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <header 
      className={`fixed top-0 left-0 right-0 z-50 w-full transition-all duration-300 ${
        scrolled 
          ? 'bg-[#0B2345]/95 backdrop-blur-md border-b border-white/10 shadow-lg py-2' 
          : 'bg-transparent border-b border-transparent py-4'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        
        {/* Logo */}
        <Link to="/" className="flex items-center gap-2 transition-opacity hover:opacity-90">
          <span className="font-heading text-2xl font-bold tracking-tight text-white drop-shadow-md">
            Aurevia<span className="text-[#D4AF37]">Travels</span>
          </span>
        </Link>

        {/* Desktop Navigation */}
        <nav className="hidden md:flex items-center gap-8">
          {NAV_LINKS.map((link) => {
            const isComingSoon = link.isComingSoon;
            const isActive = link.href && location.pathname.startsWith(link.href);

            if (isComingSoon) {
              return (
                <span
                  key={link.label}
                  className="group relative cursor-default text-sm font-medium text-white/60 transition-colors hover:text-white drop-shadow-md"
                  aria-disabled="true"
                >
                  {link.label}
                  <span className="absolute -top-3 -right-6 scale-0 rounded bg-[#D4AF37]/20 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#D4AF37] opacity-0 transition-all group-hover:scale-100 group-hover:opacity-100">
                    Soon
                  </span>
                </span>
              );
            }

            return (
              <Link
                key={link.label}
                to={link.href!}
                className={`relative text-sm font-medium transition-colors hover:text-white drop-shadow-md py-2 ${
                  isActive ? 'text-white' : 'text-white/80'
                }`}
              >
                {link.label}
                {isActive && (
                  <span className="absolute bottom-0 left-0 w-full h-[2px] bg-[#D4AF37]" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Desktop Actions */}
        <div className="hidden md:flex items-center gap-4">
          <Button asChild variant="default" className="rounded-none bg-white text-[#0B2345] hover:bg-white/90 hover:text-[#0B2345] font-semibold tracking-wide border border-transparent hover:border-white transition-all shadow-[0_4px_14px_0_rgba(255,255,255,0.1)]">
            <Link to="/build-my-trip">Build My Trip</Link>
          </Button>
        </div>

        {/* Mobile Menu Toggle */}
        <button
          className="flex items-center justify-center p-2 text-white drop-shadow-md md:hidden"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="Open main menu"
        >
          <Menu className="h-6 w-6" />
        </button>
      </div>

      {/* Mobile Navigation Overlay */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-50 bg-[#0B2345]/90 backdrop-blur-md md:hidden"
              onClick={() => setMobileMenuOpen(false)}
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed inset-y-0 right-0 z-50 w-full max-w-xs border-l border-white/10 bg-[#051124] p-6 shadow-2xl md:hidden flex flex-col"
            >
              <div className="flex items-center justify-between mb-8">
                <span className="font-heading text-xl font-bold text-white">
                  Aurevia<span className="text-[#D4AF37]">Travels</span>
                </span>
                <button
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-2 text-white/50 hover:text-white"
                  aria-label="Close menu"
                >
                  <X className="h-6 w-6" />
                </button>
              </div>

              <div className="flex flex-col gap-6 flex-1 mt-4">
                {NAV_LINKS.map((link) => {
                  const isComingSoon = link.isComingSoon;
                  const isActive = link.href && location.pathname.startsWith(link.href);

                  if (isComingSoon) {
                    return (
                      <div key={link.label} className="flex items-center justify-between opacity-60 border-b border-white/10 pb-4">
                        <span className="text-lg font-medium text-white">{link.label}</span>
                        <span className="rounded bg-[#D4AF37]/20 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#D4AF37]">
                          Soon
                        </span>
                      </div>
                    );
                  }
                  return (
                    <Link
                      key={link.label}
                      to={link.href!}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`text-lg font-medium transition-colors border-b border-white/10 pb-4 ${isActive ? 'text-[#D4AF37]' : 'text-white hover:text-[#D4AF37]'}`}
                    >
                      {link.label}
                    </Link>
                  );
                })}
              </div>

              <div className="mt-auto pt-6 border-t border-white/10">
                <Button asChild variant="default" className="w-full rounded-none h-12 text-base bg-white text-[#0B2345] hover:bg-white/90" onClick={() => setMobileMenuOpen(false)}>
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
