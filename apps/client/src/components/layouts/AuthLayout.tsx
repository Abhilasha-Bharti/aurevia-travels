import { Outlet, Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';

/**
 * Customer authentication layout.
 * Responsive single-column luxury navy & gold frame across 360px–1440px+ viewports.
 */
export function AuthLayout() {
  return (
    <div className="relative flex min-h-screen flex-col overflow-x-hidden bg-surface-dark text-foreground">
      {/* Ambient navy/gold atmospheric depth (decorative only) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(212,175,55,0.09),transparent_55%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-32 right-0 h-80 w-80 rounded-full bg-navy-600/20 blur-3xl"
      />

      {/* Subtle top navigation bar */}
      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-4 sm:px-6 sm:py-6">
        <Link
          to="/"
          className="inline-flex min-h-[40px] items-center gap-2 rounded-md px-2 py-1 text-xs font-medium text-ivory/80 transition-colors hover:text-ivory focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:text-sm"
        >
          <ArrowLeft className="h-4 w-4 text-accent" aria-hidden="true" />
          <span>Explore Aurevia Travels</span>
        </Link>

        <div className="hidden items-center gap-1.5 text-xs tracking-wider text-muted-foreground uppercase sm:inline-flex">
          <Compass className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
          <span>Bespoke Travel</span>
        </div>
      </header>

      {/* Centered customer authentication frame */}
      <main className="relative z-10 flex flex-1 items-center justify-center px-4 pt-2 pb-10 sm:px-6 sm:pb-14">
        <div className="w-full max-w-md min-w-0">
          <Link
            to="/"
            aria-label="Aurevia Travels Home"
            className="mb-6 block rounded-md text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:mb-7"
          >
            <div className="inline-flex items-center justify-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-accent/40 bg-navy-800 font-heading text-lg font-bold text-accent shadow-sm">
                A
              </span>
              <div className="text-left">
                <h1 className="font-heading text-2xl font-bold tracking-tight text-ivory sm:text-[28px]">
                  Aurevia <span className="text-accent">Travels</span>
                </h1>
              </div>
            </div>
            <p className="mt-1.5 font-display text-xs tracking-[0.2em] text-muted-foreground uppercase">
              Travel, Your Way
            </p>
          </Link>

          <section className="rounded-xl border border-surface-border bg-surface-card/95 p-5 shadow-2xl backdrop-blur-sm sm:p-8">
            <Outlet />
          </section>
        </div>
      </main>
    </div>
  );
}
