# Aurevia Travels — Homepage Before-Redesign Audit (`docs/AUREVIA_HOMEPAGE_BEFORE_AUDIT.md`)

**Date:** December 16, 2026  
**Scope:** Public Client Website (`apps/client` route `/`, Header, Footer, Tailwind/CSS design tokens, Redux integration, API availability, and browser QA status prior to homepage editorial redesign).

---

## 1. Existing Homepage Structure & File Inventory

- **Router (`apps/client/src/app/router.tsx`):** Mounts `/`, `/destinations`, `/destinations/:slug`, `/build-my-trip`, `/auth/login`, and `/auth/register` (`<Route path="*" element={<Navigate to="/" replace />} />`). Unmounted `hotels/` and `places/` feature folders exist on disk in light-mode styling (`0` live records in MongoDB).
- **Theme Tokens (`apps/client/src/styles/index.css`, `apps/client/tailwind.config.ts`):** Core Aurevia palette tokens defined (`navy: #0B2345`, `gold: #D4AF37`, `ivory: #FAF8F5`, `charcoal: #252525`, `taupe: #8A8175`), though `:root` applies dark navy `--background: 215 72% 12%` and every active homepage section rendered in consecutive dark `#051124` / `#0A1628` / `#0B2345` bands.
- **Active `/` Section Stack (`apps/client/src/features/home/pages/HomePage.tsx`):**
  1. `HeroSection.tsx` (eager LCP photography, `<h1>`, dual CTAs, Concierge Trip Planning Bar wired to Redux `tripPlanning` & `/build-my-trip` query params).
  2. `ValueStrip.tsx` (4 text pillars on `#0B2345`).
  3. `FeaturedDestinations.tsx` (up to 4 `isFeatured` published destinations with region name lookup & fallback media handling).
  4. `SignatureExperiences.tsx` (5 static image cards linking to `/build-my-trip`).
  5. `BuildYourJourney.tsx` (text column + 4 dark feature tiles on `#051124`).
  6. `HowItWorks.tsx` (4 numbered steps on `#0A1628` anchored at `#how-it-works`).
  7. `FinalCTA.tsx` (closing background photography + dual CTAs on `#051124`).
- **Unused Legacy Components on Disk (`apps/client/src/features/home/components/`):** `BudgetSection.tsx`, `ConciergeSection.tsx`, `LeadConversion.tsx`, `NoDeadEndSection.tsx`, `ServicesSection.tsx`, `SignatureJourneys.tsx`, `SignaturePackages.tsx`, `TravelInspiration.tsx`, `WhyAurevia.tsx`.

---

## 2. Reusable Components & Logic to Preserve

- **`HeroSection.tsx` Concierge Trip Planning Bar:** Published destination select (`clientDestinations.destinations`), min-today departure date input, traveler selector, INR budget selector, Redux synchronization (`updateDraft`, `updateTravelers`, `updateBudget`), and `/build-my-trip?...` query-param persistence.
- **`FeaturedDestinations.tsx` Data & Fallback Logic:** Single coordinated `fetchDestinations({ limit: 50 })` + `fetchRegions(undefined)` fetch inside `HomePage.tsx`, `regionNameMap` resolution (avoiding raw ObjectIds), video thumbnail guard, `onError` image fallback, and graceful empty/error states.
- **Core UI & Motion Accessibility:** `Button.tsx` (`asChild` forwarding via `cloneElement`), `Container.tsx`, `SectionHeading.tsx`, `LoadingState.tsx`, `ErrorState.tsx`, `Providers` (`<MotionConfig reducedMotion="user">`), `FadeIn.tsx`, `SlideUp.tsx`, and `Header.tsx` auth state + keyboard `Escape` + mobile drawer accessibility.

---

## 3. Visual, UX & Content Weaknesses Found

1. **Monotone All-Dark Canvas:** 100% of `/` stacked `#051124`, `#0B2345`, and `#0A1628` sections back-to-back, losing the luxury editorial contrast between cinematic dark bands and warm ivory (`#F8F6F0`) reading sections.
2. **Incomplete Storytelling Depth for Hybrid Platform:** The 7-section page omitted structured discovery for Travel Styles (`Explore by Travel Style`), Curated Journeys / Packages overview (`Journeys Curated for You` grounded honestly without fake packages), split-image `Build Your Own Journey` presentation, `Stays & Travel Services` introduction, `Human + AI Concierge` explanation, non-fabricated `Trust & Customer Experience`, and homepage `FAQ`.
3. **Navbar & Footer Discovery Limits:** Header offered only `Destinations` and `How It Works`, omitting clear anchor navigation for `Explore`, `Packages`, `Experiences`, `Stay & Transport`, and `About`, as well as quick utility discovery without clutter.
4. **Hero Copy & Planning Bar Polish:** Headline (`Crafted Escapes, Designed Around You`) differed from the intended luxury positioning (`Extraordinary Journeys. Thoughtfully Crafted.`), lacked an explicit secondary destinations anchor / planning clarity, and the planning bar sat inside a dark box without refined visual separation from an ivory section below.
5. **Responsive Breakpoint Coverage Needed (`360px` to `1440px`):** Expanding navbar links (`Home`, `Explore`, `Packages`, `Experiences`, `Stay & Transport`, `About` + `Build My Trip` + account controls) risks crowding at `md` (`768px`)–`lg` (`1024px`) unless responsive typography, breakpoint grouping, and mobile drawer structure are carefully engineered.

---

## 4. Data Availability & Route Safety Constraints

Verified read-only against MongoDB `aurevia_dev` and backend routes:
- `destinations`: `7` published, `4` draft (`11` total); `6/7` published destinations lack uploaded `media[]` entries and use `STATIC_IMAGES.fallbackDestination`.
- `regions`: `2` active | `countries`: `1` (`IN`).
- `hotels`: `0` | `rooms`: `0` | `places`: `0` | `packages`: **Backend/DB module not implemented yet** (deferred to Phase 1).
- **Critical Route Guard:** Client router does not mount `/hotels` or `/places` yet (`*` redirects to `/`), and `/packages` does not exist yet. Therefore, homepage navigation/sections introducing Packages, Stays, Transport, or Travel Styles **must not link to nonexistent routes or fabricate prices/availability/reviews**. Every CTA must point to verified working destinations (`/destinations`, `/destinations/:slug`, `/build-my-trip`, `/auth/login`, `/auth/register`, or valid homepage section anchors `/#...`).

---

## 5. Browser QA Status (Before Audit)

- **Port Status Observed:** `apps/client` Vite server listening on `[::1]:5173` (PID `12892`); backend API (`:5000`) had no active listener during pre-audit check.
- **Chrome DevTools Automation:** `Test-Path "$env:LOCALAPPDATA\Google\Chrome\User Data\DevToolsActivePort"` returned `False`.
- **Status:** **Browser visual QA (Before): BLOCKED / NOT EXECUTED** (no Chrome remote-debugging instance available). All before-state findings above are verified directly from code inspection and static/runtime configuration checks.
