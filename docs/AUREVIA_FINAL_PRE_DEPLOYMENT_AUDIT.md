# Aurevia Travels — Final Pre-Deployment Audit & Client Demo Readiness

**Audit Date:** December 6, 2026 (`2026-12-06T13:14+05:30`)  
**Project Root:** `E:\Aurevia-Travels`  
**Audit Scope:** Strict read-only inspection of monorepo code, configuration, Git working tree, MongoDB (`aurevia_dev`), live local processes/APIs, automated verification commands, and deployment readiness. Zero source, dependency, configuration, or database records were modified.

**Final Verdict:** **NOT READY — CRITICAL BLOCKERS REMAIN**

---

## 1. Executive Summary

Since [docs/AUREVIA_PROJECT_HEALTH_AUDIT.md](file:///E:/Aurevia-Travels/docs/AUREVIA_PROJECT_HEALTH_AUDIT.md) (written `2026-12-02 16:23:20 IST`), the codebase has made major progress across **P0** security, error handling, runtime stability, and tooling:
- **P0-01** (`admin` auth separation + `requireInternalRole` across `/admin*` and media routes + Admin UI role gates) is **implemented and tested**.
- **P0-02** (public/admin visibility isolation + Mongoose `CastError -> 400 VALIDATION_ERROR`) is **mostly complete**, with one confirmed residual gap: `listRooms` and `getRoomById` in `apps/server/src/modules/hotels/hotel.service.ts` force `Room.status = 'published'` without verifying that the parent `Hotel` is `'published'`.
- **P0-04** (single backend process on `:5000`, healthy MongoDB connection, Vite proxy `503` JSON fallback without stack-trace leakage) is **complete and verified live**.
- **P0-03** (non-breaking `npm audit fix` reducing vulnerabilities from `20` down to `4`, ESLint v9 flat config restored, `npm run lint` passing with `0` errors) is **complete for non-breaking remediation**, leaving `1` high-severity production dependency issue (`zod <4.6.6`, major v4 upgrade required) and `3` vitest dev-only findings.

However, **Aurevia Travels is NOT YET READY for a hosted client demo deployment** because of five concrete blockers:
1. **Production Cookie & Reverse-Proxy Misconfiguration (`render.yaml` + `apps/server/src/app.ts`):** Separate-origin Render static frontends and Express API lack `REFRESH_COOKIE_SAMESITE=none` / `REFRESH_COOKIE_SECURE=true` (breaking cross-origin session refresh) and `app.set('trust proxy', 1)` (breaking per-IP rate limiting).
2. **Production Media Breakage (`/uploads/...` vs. Cloudinary):** Seeded/published media URLs in `aurevia_dev` use local relative `/uploads/...` paths (`client/src/lib/media-utils.ts` returns raw relative URLs), which break on separate-origin static hosting under `/* -> /index.html` SPA rewrites and fail Render ephemeral-disk persistence; `validateEnv()` rejects production startup without Cloudinary credentials unless forced local.
3. **Public Room Parent-Hotel Check Missing (`hotel.service.ts:131-168`):** Published rooms under a `draft` or `archived` hotel remain publicly readable via `/api/v1/hotels/:hotelId/rooms` and `/api/v1/rooms/:id`.
4. **Empty & Unwired Secondary Inventory (`Hotels` & `Places`) + Broken Geo Endpoints:** `aurevia_dev` has `0` hotels, `0` places, and `0` rooms; `Hotels`/`Places` pages are unrouted on the client (`Soon` badges in header/footer), and both Client and Admin `hotel.api.ts` / `place.api.ts` call non-existent `/hotels|places/countries|regions` routes (`404`).
5. **No Live Browser Verification:** Chrome DevTools remote debugging was unavailable during this audit (`DevToolsActivePort` `ENOENT`), so rendered layout, browser console logs, and responsive behavior on `:5173` and `:5174` remain **Not verified in browser**.

---

## 2. Current Project Status

| Priority | Task | Status | Evidence | Remaining Work |
|---|---|---|---|---|
| **P0** | Admin authentication and internal-role RBAC | **Complete** *(Implemented + Tested; Browser N/V)* | `requireInternalRole.ts`, `POST /api/v1/auth/admin/login`, `GET /api/v1/auth/admin/me`, `/admin*` & media routes guarded, `authSlice.ts`, `ProtectedRoute`, `258` server tests + `35` admin tests pass. | Fix minor `isRefreshRequest` path in `apps/admin/src/lib/api-client.ts:30` (`/auth/login` -> `/auth/admin/login`) and verify end-to-end in a live browser. |
| **P0** | Public/Admin visibility isolation | **Partial** *(Implemented + Tested + Live HTTP checked)* | `queryHotels`, `queryPlaces`, `queryRooms` force `'published'` on public routes; `errorHandler.ts` maps `CastError` -> `400 VALIDATION_ERROR` (live `GET /rooms/invalid-id` -> `400`); `/hotels/admin/:hotelId/rooms` & `/rooms/admin/:id` wired. | Enforce parent `Hotel.status === 'published'` check in `listRooms` and `getRoomById` (`hotel.service.ts:131-168`). |
| **P0** | Backend process stability | **Complete** *(Verified live)* | Single `:5000` listener (`PID 14096` under `tsx watch` `PID 13200`), `mongod.exe` (`PID 4348`) on `127.0.0.1:27017`, `GET /api/v1/health` -> `200`, Vite proxy `503` JSON fallback observed during watcher reload. | Configure `app.set('trust proxy', 1)` before reverse-proxy hosting. |
| **P0** | Dependency security and ESLint | **Partial** *(Tooling complete; 1 prod major-upgrade vuln remains)* | `eslint.config.mjs` created; `npm run lint` exits `0` (`0` errors, `216` warnings); `npm audit fix` without `--force` cut `20` vulns -> `4` (`1` prod high in `zod <4.6.6`, `3` vitest dev-only). | Plan `zod` v3 -> v4 upgrade (and optional `vitest` v5 dev upgrade) separately with full validation regression testing. |
| **P1** | Core website foundation | **Partial** *(Implemented + Built; Destinations & Inquiries live)* | Homepage, Header, Footer, `/destinations`, `/destinations/:slug`, `/build-my-trip`, `/auth/login`, `/auth/register`, Admin Dashboard, Destinations, Inquiries, Employees/Roles work against API/tests. | Fix `/hotels|places/countries|regions` API paths in Client/Admin slices, address dark-navy `text-primary` in `TravelStyleStep.tsx` / `TripReview.tsx` / `TripProgress.tsx`, add demo/cloud media URLs, and run browser QA. |
| **P2** | Core travel business functionality | **Pending / Partial** | Hotel/Room/Place models, Admin CRUD pages, and Client `HotelsPage`/`PlacesPage` source files exist, but `aurevia_dev` has `0` hotels/places/rooms and Client routes are disabled (`Soon`). | Seed/create demo Hotels, Rooms, and Places via Admin, fix `text-primary` in `HotelsPage`/`PlacesPage`, and wire routes in `apps/client/src/app/router.tsx` (or keep explicitly hidden as `Soon` for a Destinations-only demo). |
| **P3** | Premium experience and UI polish | **Partial** | Hero, animations (`FadeIn`), lightbox/gallery, responsive header/drawer exist; `apps/client` entry chunk `504.85 kB` (>500 kB Vite warning); unused sections exist (`BudgetSection.tsx`, `HowItWorks.tsx`, `SignaturePackages.tsx`). | Split client vendor chunks (`manualChunks`), clean unused components, polish mobile responsiveness in live browser. |
| **P4** | Advanced features and integrations | **Pending** | `forgotPassword` has `// TODO: Send email` (`SMTP_*` unset); Cloudinary credentials blank locally; Razorpay & AI itinerary not implemented. | Configure Cloudinary for deployment; wire SMTP for password reset; defer AI/payments per roadmap. |
| **P5** | Future expansion | **Pending** | Multi-country/region schema ready (`countries`, `regions`); `BudgetStep`/validation currently INR-focused (`₹`). | International multi-currency & localization out of demo scope. |

*Verification Legend:* **Implemented** (code present), **Tested** (unit/integration suite passed), **Live HTTP** (verified via Node `fetch` against `:5000`/`:5173`/`:5174`), **Not verified in browser** (Chrome DevTools disconnected).

---

## 3. P0 Completion Verification

### P0-01 — Admin Authentication and RBAC
- **Verified Implemented & Tested:**
  - `POST /api/v1/auth/admin/login` ([auth.routes.ts](file:///E:/Aurevia-Travels/apps/server/src/modules/auth/auth.routes.ts#L28)) delegates to `adminLogin` ([auth.service.ts](file:///E:/Aurevia-Travels/apps/server/src/modules/auth/auth.service.ts#L194-L202)) -> `handlePasswordLogin(..., { requireInternal: true })`. Crucially, password verification runs **before** checking `INTERNAL_ROLES`, preventing unauthenticated email/role enumeration; authenticated `customer` logins throw `403 AuthorizationError`.
  - `GET /api/v1/auth/admin/me` ([auth.routes.ts](file:///E:/Aurevia-Travels/apps/server/src/modules/auth/auth.routes.ts#L57)) is protected by `authenticate, requireInternalRole`.
  - Public `POST /api/v1/auth/login` (`requireInternal: false`) and `GET /api/v1/auth/me` remain intact for customer login/session restoration.
  - [requireInternalRole.ts](file:///E:/Aurevia-Travels/apps/server/src/core/middleware/requireInternalRole.ts) rejects missing `req.user` (`401 AuthenticationError`) and non-`INTERNAL_ROLES` (`403 AuthorizationError`), tested across all 8 internal roles in [requireInternalRole.test.ts](file:///E:/Aurevia-Travels/apps/server/src/core/middleware/__tests__/requireInternalRole.test.ts).
  - Admin & media routes in [destination.routes.ts](file:///E:/Aurevia-Travels/apps/server/src/modules/destinations/destination.routes.ts), [place.routes.ts](file:///E:/Aurevia-Travels/apps/server/src/modules/places/place.routes.ts), [hotel.routes.ts](file:///E:/Aurevia-Travels/apps/server/src/modules/hotels/hotel.routes.ts), and [room.routes.ts](file:///E:/Aurevia-Travels/apps/server/src/modules/hotels/room.routes.ts) enforce `authenticate, requireInternalRole, authorize(...)`. Routes in [dashboard.routes.ts](file:///E:/Aurevia-Travels/apps/server/src/modules/dashboard/dashboard.routes.ts), [user.routes.ts](file:///E:/Aurevia-Travels/apps/server/src/modules/users/user.routes.ts), and [inquiry.routes.ts](file:///E:/Aurevia-Travels/apps/server/src/modules/inquiries/inquiry.routes.ts) enforce `Permission.*` sets excluded from `UserRole.CUSTOMER`.
  - Admin frontend ([auth.api.ts](file:///E:/Aurevia-Travels/apps/admin/src/features/auth/api/auth.api.ts), [authSlice.ts](file:///E:/Aurevia-Travels/apps/admin/src/features/auth/store/authSlice.ts), [router.tsx](file:///E:/Aurevia-Travels/apps/admin/src/app/router.tsx#L106-L115)) uses `/auth/admin/login` + `/auth/admin/me` and rejects non-internal roles in `loginUser`, `initAuth`, and `ProtectedRoute`.
- **Minor Remaining Gap:** [apps/admin/src/lib/api-client.ts](file:///E:/Aurevia-Travels/apps/admin/src/lib/api-client.ts#L29-L31) `isRefreshRequest` still matches `config.url === '/auth/login'` instead of `'/auth/admin/login'`, so if a stale in-memory token exists prior to re-login it is sent on the `/auth/admin/login` request header (and retry check does not exempt `/auth/admin/login`).

### P0-02 — Public and Admin Visibility Isolation
- **Verified Implemented & Tested:**
  - `listHotels` & `listHotelsAdmin` ([hotel.service.ts](file:///E:/Aurevia-Travels/apps/server/src/modules/hotels/hotel.service.ts#L10-L59)), `listPlaces` & `listPlacesAdmin` ([place.service.ts](file:///E:/Aurevia-Travels/apps/server/src/modules/places/place.service.ts)), and `listRooms` & `listRoomsAdmin` (`hotel.service.ts:131-156`) share clean helpers with `publicOnly: true` ignoring client `query.status`. Live HTTP probes `GET /api/v1/hotels?status=draft`, `GET /api/v1/places?status=draft`, and `GET /api/v1/destinations?status=draft` exposed `0` draft records.
  - Admin controllers ([hotel.controller.ts](file:///E:/Aurevia-Travels/apps/server/src/modules/hotels/hotel.controller.ts#L15-L22), [place.controller.ts](file:///E:/Aurevia-Travels/apps/server/src/modules/places/place.controller.ts#L15-L22)) wire admin listings to `listHotelsAdmin`, `listPlacesAdmin`, `listRoomsAdmin`, and `getRoomByIdAdmin`.
  - Admin API URLs in [apps/admin/src/features/hotels/api/hotel.api.ts](file:///E:/Aurevia-Travels/apps/admin/src/features/hotels/api/hotel.api.ts#L206-L248) point `listRoomsAdmin` to `/hotels/admin/${hotelId}/rooms` and `getRoomByIdAdmin` to `/rooms/admin/${id}` while keeping `POST`/`PATCH`/`DELETE` room mutations intact.
  - [errorHandler.ts](file:///E:/Aurevia-Travels/apps/server/src/core/middleware/errorHandler.ts#L23-L35) converts Mongoose `CastError` to HTTP `400 VALIDATION_ERROR`. Live `GET http://localhost:5000/api/v1/rooms/invalid-id` returned `400 {"success":false,"error":{"code":"VALIDATION_ERROR","message":"Invalid _id format",...}}`.
- **Confirmed P0-02 Security Gap:**
  - In [hotel.service.ts](file:///E:/Aurevia-Travels/apps/server/src/modules/hotels/hotel.service.ts#L131-L162), `listRooms` and `getRoomById` enforce `Room.status = 'published'` **without checking whether the parent `Hotel` (`hotelId`) has `status === 'published'`**. Published rooms belonging to a `draft` or `archived` hotel can still be queried publicly by hotel/room ID.

### P0-04 — Runtime Stability & Vite Proxies
- **Verified Live:**
  - Single backend listener on `:::5000` (`PID 14096`, parent `PID 13200` `tsx watch src/server.ts`, parent `PID 10620` `npm run dev`). Zero duplicate or orphaned backend watchers remain.
  - `mongod.exe` (`PID 4348`) bound strictly to `127.0.0.1:27017`; `GET http://localhost:5000/api/v1/health` returned `200 OK` (`database: "connected"`).
  - Client Vite (`PID 8780`, `:5173`) and Admin Vite (`PID 7388`, `:5174`) proxy `/api/*` cleanly (`GET /api/v1/health` -> `200`, `POST /api/v1/auth/admin/login` invalid creds -> `401 AUTHENTICATION_ERROR`).
  - During a brief `tsx watch` restart at `11:37:55 IST`, `POST http://localhost:5174/api/v1/auth/admin/login` returned the configured `503 {"success":false,"error":{"code":"SERVICE_UNAVAILABLE","message":"Backend API server is unreachable on port 5000"}}` JSON from [apps/admin/vite.config.ts](file:///E:/Aurevia-Travels/apps/admin/vite.config.ts) and [apps/client/vite.config.ts](file:///E:/Aurevia-Travels/apps/client/vite.config.ts) with zero stack traces or secrets.

### P0-03 — Dependency Security & ESLint
- **Verified:**
  - [eslint.config.mjs](file:///E:/Aurevia-Travels/eslint.config.mjs) configured at root; root [package.json](file:///E:/Aurevia-Travels/package.json#L17) runs `eslint packages && eslint apps/server && eslint apps/admin && eslint apps/client` cleanly (`0` errors, `216` warnings — split per workspace to prevent V8 Zone OOM seen when linting all apps simultaneously in one process).
  - `package-lock.json` updated cleanly via non-breaking `npm audit fix` and root ESLint devDependency installation (`--force` never used).
  - Live `npm audit` and `npm audit --omit=dev` verified (Section 9).

---

## 4. Security Audit Results

| Area | Status | Notes |
|---|---|---|
| Admin Auth & Privilege Separation | **Strong (minor client polish)** | Dedicated `/auth/admin/login` + `/auth/admin/me` + `requireInternalRole`; password verified prior to role check (anti-enumeration). Fix `isRefreshRequest` in `admin/src/lib/api-client.ts:30`. |
| CSRF & Origin Controls | **Strong** | [validateOrigin.ts](file:///E:/Aurevia-Travels/apps/server/src/core/middleware/validateOrigin.ts) requires `X-Requested-With: XMLHttpRequest` + exact trusted `Origin` match (no wildcard, no `Referer` fallback, rejects `null`/malformed). |
| Refresh Token Rotation & Storage | **Strong** | SHA-256 hashed refresh tokens, atomic rotation, grace-period concurrency protection, replay revocation, and `httpOnly` cookie options validated via [env.ts](file:///E:/Aurevia-Travels/apps/server/src/config/env.ts#L136-L168). |
| Public/Admin Visibility | **Good (1 gap)** | Destinations/Places/Hotels force `published`; `listRooms`/`getRoomById` must also verify parent `Hotel.status === 'published'`. |
| Input Validation & Error Sanitization | **Good (1 medium issue)** | Zod request validation + `CastError` -> `400` + `11000` -> `409`; unhandled errors suppress stack in production. **Unescaped `$regex`** remains in [user.service.ts](file:///E:/Aurevia-Travels/apps/server/src/modules/users/user.service.ts#L71-L77) (`search` input), risking ReDoS on staff search. |
| Production Proxy / Rate Limiting | **Needs Fix Before Deploy** | [app.ts](file:///E:/Aurevia-Travels/apps/server/src/app.ts) does not set `app.set('trust proxy', 1)`, degrading `express-rate-limit` accuracy behind Render/Nginx/CDN proxies. |
| Secrets Hygiene | **Clean** | `.env*` ignored by Git; `.env.example` holds placeholders only; no secrets exposed in code or logs. |

---

## 5. Client Website Audit (`apps/client`)

*Live browser rendering/console/mobile overflow on `:5173` could not be inspected (`Chrome DevTools` disconnected — **Not verified in browser**). Findings below come from source inspection, automated tests (`47/47`), production Vite build, and live HTTP checks.*

- **Fully Functional (Implemented + Tested + Live API Ready):**
  - `/` Homepage hero + sections (`FeaturedDestinations` pulls published featured destinations from `/api/v1/destinations`, though 6 of 7 published DB destinations currently have `media: []` except `Sonmarg`).
  - `/destinations` listing & `/destinations/:slug` detail page (search, Country -> Region cascading filter, pagination, SEO `<title>`/`<meta>`, `PlanMyTripModal`, gallery).
  - `/build-my-trip` 6-step inquiry wizard submitting validated leads to `POST /api/v1/inquiries` (verified against 32 inquiry docs & integration tests).
  - `/auth/login` and `/auth/register` customer authentication + `Sign Out` in Header.
- **UI-Only / Disabled / Incomplete:**
  - `Stays`, `Experiences`, `Packages` in [Header.tsx](file:///E:/Aurevia-Travels/apps/client/src/components/layouts/Header.tsx#L10-L15) and `Signature Packages`, `Hotels & Stays`, `Experiences`, `Travel Concierge`, `Transfers & Cabs`, `Local Guides`, `Company`/`Support` links in [Footer.tsx](file:///E:/Aurevia-Travels/apps/client/src/components/layouts/Footer.tsx#L4-L31) are non-navigable `Soon` labels.
  - `HotelsPage`, `HotelDetailPage`, `PlacesPage`, `PlaceDetailPage` exist in source but are **not mounted** in [apps/client/src/app/router.tsx](file:///E:/Aurevia-Travels/apps/client/src/app/router.tsx); navigating to `/hotels` or `/places` hits `<Navigate to="/" replace />`.
  - Promotional home components (`SignatureJourneys`, `ConciergeSection`, `TravelInspiration`) showcase planned experiences (`UI-only`, no backend AI or package booking engine).
- **Bugs Confirmed in Code:**
  - **Broken API Paths (Dormant in unwired pages):** [apps/client/src/features/hotels/api/hotel.api.ts](file:///E:/Aurevia-Travels/apps/client/src/features/hotels/api/hotel.api.ts#L50-L64) and [apps/client/src/features/places/api/place.api.ts](file:///E:/Aurevia-Travels/apps/client/src/features/places/api/place.api.ts#L49-L63) call `/hotels/countries|regions` and `/places/countries|regions` (server returns `404`; must use `/destinations/countries|regions`).
  - **Dark-on-Dark Contrast Bug (`text-primary` = `#0C2340` on `#051124`):** Fixed in `BudgetStep.tsx`, **but still present** in [TravelStyleStep.tsx](file:///E:/Aurevia-Travels/apps/client/src/features/trip-planning/components/steps/TravelStyleStep.tsx#L40) (selected style cards), [TripReview.tsx](file:///E:/Aurevia-Travels/apps/client/src/features/trip-planning/components/steps/TripReview.tsx#L139) (success icon), [TripProgress.tsx](file:///E:/Aurevia-Travels/apps/client/src/features/trip-planning/components/TripProgress.tsx#L22-L61), and unwired `HotelsPage.tsx` / `PlacesPage.tsx` / unused `BudgetSection.tsx`, `HowItWorks.tsx`, `SignaturePackages.tsx`.
  - **Client Main Chunk Warning:** `index-6CBWjUgR.js` is `504.85 kB` (`163.78 kB` gzip) without `manualChunks`.

---

## 6. Admin Portal Audit (`apps/admin`)

*Live authenticated browser inspection on `:5174` could not be executed (**Not verified in browser**; unauthenticated `/login` HTTP `200` + `/api/v1/auth/admin/login` proxy behavior verified).*

- **Implemented & Wired Routes ([apps/admin/src/app/router.tsx](file:///E:/Aurevia-Travels/apps/admin/src/app/router.tsx) & [AdminShell.tsx](file:///E:/Aurevia-Travels/apps/admin/src/layouts/AdminShell.tsx)):**
  - `/login`, `/forgot-password`, `/reset-password` (public auth routes)
  - Role-gated sidebar navigation (`ADMIN_NAV_GROUPS`) filtering links by `Permission.*`:
    - `/dashboard` (`DASHBOARD_READ`)
    - `/inquiries` (`LEADS_READ`)
    - `/destinations`, `/destinations/new`, `/destinations/:id/edit` (`DESTINATIONS_READ`)
    - `/places`, `/places/new`, `/places/:id/edit` (`PLACES_READ`)
    - `/hotels`, `/hotels/new`, `/hotels/:id/edit` (`ACCOMMODATIONS_READ`)
    - `/employees`, `/roles` (`USERS_READ`)
- **Confirmed Gaps in Admin Portal:**
  - **Broken Geography Thunks in Hotel/Place APIs:** [apps/admin/src/features/hotels/api/hotel.api.ts](file:///E:/Aurevia-Travels/apps/admin/src/features/hotels/api/hotel.api.ts#L89-L126) and [apps/admin/src/features/places/api/place.api.ts](file:///E:/Aurevia-Travels/apps/admin/src/features/places/api/place.api.ts#L89-L126) still point `listCountries`/`createCountry`/`listRegions`/`createRegion` at non-existent `/hotels/countries|regions` and `/places/countries|regions` (`hotelSlice.ts` and `placeSlice.ts` import these helpers, while `HotelFormPage` and `PlaceFormPage` currently bypass them via `fetchDestinations`).
  - **`isRefreshRequest` Stale Path:** `apps/admin/src/lib/api-client.ts:30` still checks `'/auth/login'` instead of `'/auth/admin/login'`.
  - **Forgot Password Flow Non-Deliverable:** `/forgot-password` calls backend `auth.service.ts:460`, which stores the token without sending email (`// TODO: Send email`).
  - **Empty Inventory Collections:** `/hotels` and `/places` currently show empty states because `aurevia_dev` contains `0` hotels, `0` places, and `0` rooms.

---

## 7. Database Integrity Findings (`aurevia_dev`)

Verified strictly read-only against `mongodb://127.0.0.1:27017/aurevia_dev` (`mongod.exe` v8.2.6, `PID 4348`):

| Collection | Count | Notes / Integrity |
|---|---|---|
| `countries` | `1` | Active (`India`) |
| `regions` | `2` | Active (`Kashmir` / `Ladakh`) |
| `destinations` | `11` | `5` published + featured, `2` published + non-featured, `4` draft. Only `Sonmarg` has sample `media[]` entries (`3` local `/uploads/...` items). |
| `places` | `0` | Empty |
| `hotels` | `0` | Empty |
| `rooms` | `0` | Empty |
| `inquiries` | `32` | Live customer leads |
| `users` | `10` | **Explained discrepancy (`9 -> 10`):** see below. |

- **User Count Discrepancy Investigation (`9` -> `10`):**
  - The earlier audit ([AUREVIA_PROJECT_HEALTH_AUDIT.md](file:///E:/Aurevia-Travels/docs/AUREVIA_PROJECT_HEALTH_AUDIT.md#L149), saved `2026-12-02 16:23:20 IST`) recorded **9** users (`8` seeded staff accounts created `2026-10-14` + `1` customer `abhilashabharti309@gmail.com` created `2026-10-29`).
  - Querying safe metadata (`_id`, `email`, `name`, `role`, `status`, `createdAt`, `updatedAt`) confirms **10** records in the same `aurevia_dev.users` collection. The 10th record is `_id: 6b1007a5eeedbe76a4d165f4` (`babhilasha045@gmail.com`, `role: "customer"`, `status: "active"`), with `createdAt: 2026-12-02T11:57:25.578Z` (**`2026-12-02 17:27:25 IST`**) and `updatedAt: 2026-12-02T11:58:59.604Z`.
  - It did **not** exist at the `14:54 IST` backup or `16:23 IST` audit, is **not** from another DB/query, and was **not** created by any P0 task (which began after `17:53:44 IST`) or test suite (`0` server tests reference `27017` or `aurevia_dev`). It reflects a normal customer registration roughly 1 hour after the original audit.
- **Seed & Migration Safety:** `apps/server/scripts/seed.ts` uses `User.findOne({ email })` before creating accounts (idempotent — does not overwrite existing accounts when run safely).

---

## 8. Test, Lint, Typecheck, and Build Results

All scripts below were executed directly from `E:\Aurevia-Travels` during this audit (`2026-12-06`):

| Check | Command | Result | Details |
|---|---|---|---|
| **ESLint** | `npm run lint` | **PASS (`0` errors)** | `packages`: `0` errors / `0` warnings; `apps/server`: `0` errors / `127` warnings; `apps/admin`: `0` errors / `44` warnings; `apps/client`: `0` errors / `45` warnings. |
| **TypeScript** | `npm run typecheck` | **PASS (`0` errors)** | `@aurevia/shared-types`, `@aurevia/validation`, `@aurevia/admin`, `@aurevia/client`, `@aurevia/server` all exited `0`. |
| **Tests** | `npm test` | **PASS (`375/375`)** | **35 test files passed:** `validation` (`35`, `1` file), `admin` (`35`, `5` files), `client` (`47`, `6` files), `server` (`258`, `23` files). |
| **Client Build** | `npm run build -w apps/client` *(via `npm run build`)* | **PASS (warning)** | `2143` modules built in `10.59s`; chunk warning on `index-6CBWjUgR.js` (`504.85 kB` / `163.78 kB` gzip). |
| **Admin Build** | `npm run build -w apps/admin` *(via `npm run build`)* | **PASS** | `1735` modules built cleanly in `9.16s`. |
| **Server Build** | `npm run build -w apps/server` *(via `npm run build`)* | **PASS** | `tsc` compiled cleanly (`dist/src/server.js`). |

---

## 9. Dependency Audit Results (`npm audit` on `2026-12-06`)

Verified live against `https://registry.npmjs.org` without `--force` or unapproved upgrades:

| Command | Summary | Package(s) & Advisories | Scope & Impact |
|---|---|---|---|
| `npm audit` | **4 vulnerabilities** (`1` moderate, `1` high, `2` critical) | `@vitest/mocker <=4.1.11` (`GHSA-82fw-gwwq-j7x9`, `GHSA-qxg6-89mg-rqv8`), `tinypool <=2.1.1` (`GHSA-5gmw-xhrv-c9v3`, `GHSA-85c8-ppgw-ccpr`), `zod <4.6.6` (`GHSA-mrhx-c7xc-m3w5`) | `vitest` tree (`3` vulns) is **dev/test tooling only**. `zod` (`1` high) is a **production runtime dependency**. Fix requires breaking majors (`vitest@5.1.2`, `zod@4.6.7`). |
| `npm audit --omit=dev` | **1 high vulnerability** | `zod <4.6.6` (`GHSA-mrhx-c7xc-m3w5`: memory exhaustion on oversized constrained collections) | Production runtime only (`@aurevia/server`, `@aurevia/validation`). |

---

## 10. Deployment Readiness Assessment

| Requirement | Current State | Client Demo Readiness Risk |
|---|---|---|
| **Client / Admin / API Separation** | `render.yaml` defines 3 separate Render services (`aurevia-api-staging`, `aurevia-client-staging`, `aurevia-admin-staging`) with `VITE_API_BASE_URL` and `/* -> /index.html` SPA rewrites. | **HIGH:** Without same-site custom domains or explicit `SameSite=None` + `Secure=true`, separate Render URLs fail cookie auth. |
| **Refresh Cookies & HTTPS** | `env.ts` validates `SameSite=None -> Secure=true` and blocks PSL suffixes (`onrender.com`, `vercel.app`), **but `render.yaml` omits `REFRESH_COOKIE_SAMESITE=none` and `REFRESH_COOKIE_SECURE=true`**, leaving `lax` by default! | **BLOCKER:** Cross-origin `/api/v1/auth/refresh` and `logout` fail silently across separate staging origins (`SameSite=Lax` dropped on cross-site XHR; Chrome third-party cookie restrictions also threaten `.onrender.com`). |
| **Reverse Proxy & Rate Limiting** | `apps/server/src/app.ts` does not call `app.set('trust proxy', 1)`. | **HIGH:** Multiple demo attendees behind Render's proxy share a single `100/15m` API limit and `10/15m` inquiry rate limit. |
| **Media Storage & Existing `/uploads` URLs** | `validateEnv()` (`env.ts:203-218`) aborts production startup if `CLOUDINARY_*` are unset (unless `MEDIA_STORAGE_PROVIDER=local`). Meanwhile, `Sonmarg` in `aurevia_dev` stores `/uploads/...` URLs and `media-utils.ts` renders relative URLs without an API origin prefix. | **BLOCKER:** Relative `/uploads/...` media breaks (`404` / HTML rewrite) on separate static sites and vanishes on container restarts. Must configure Cloudinary + migrate media (`npm run migrate:media`). |
| **MongoDB Hosting** | Currently local `127.0.0.1:27017` (`aurevia_dev`). | Must provision MongoDB Atlas (or managed MongoDB) and load verified curated demo data (`countries`, `regions`, published `destinations` with images). |
| **Demo Data Completeness** | `7` published destinations (`6` have empty `media: []`!), `0` hotels, `0` places, `0` rooms. | Even Destinations-only demo looks sparse without cover images on the other 6 published destinations; Hotels/Places cannot be demoed unless populated + routed. |
| **SPA Routing & Error Fallback** | `render.yaml` includes `/* -> /index.html` rewrites for Client & Admin; Vite `503` proxy fallback works locally. | Hosted static bundles bypass Vite dev proxy and depend directly on `VITE_API_BASE_URL` + server `CORS_ORIGINS`. |
| **Bundle Performance** | Client entry bundle `504.85 kB` (>500 kB warning); `dist` builds cleanly. | Low/Medium UX impact on slow mobile networks; easy win via `manualChunks`. |
| **Deployment Docs & Rollback** | Architecture docs exist under `docs/`; `render.yaml` exists; no dedicated client-demo runbook or DB-to-Atlas export/rollback runbook. | Should document exact Render/Vercel + Atlas deploy & rollback checklist before launch. |

---

## 11. Priority-Wise Remaining Work

### P0 — Critical Before Any Demo Deployment
1. **P0-DEPLOY-01 — Configure Cross-Origin Auth Cookies & Proxy Trust for Production/Staging**
   - **Files:** `render.yaml`, `apps/server/src/app.ts`
   - **Impact:** Without `app.set('trust proxy', 1)` and cross-origin cookie settings (`REFRESH_COOKIE_SAMESITE=none`, `REFRESH_COOKIE_SECURE=true`, or same-site custom domain routing `/api` + `/uploads` via one host), logins fail refresh persistence and rate limiting blocks shared traffic.
   - **Recommended Solution:** Add `app.set('trust proxy', 1)` in `app.ts`; prefer a same-site reverse-proxy / custom domain (`app.aurevia.com`, `admin.aurevia.com`, `api.aurevia.com` with `REFRESH_COOKIE_DOMAIN`), OR add `REFRESH_COOKIE_SAMESITE=none` and `REFRESH_COOKIE_SECURE=true` in `render.yaml` while verifying browser cookie behavior on target hosts.
   - **Effort:** Small | **Blocks Client Demo:** **YES**

2. **P0-DEPLOY-02 — Configure Cloudinary & Migrate Local `/uploads/...` Media**
   - **Files:** Hosting env (`CLOUDINARY_*`), `apps/server/scripts/migrate-media-to-cloudinary.ts`, `aurevia_dev.destinations` (staging DB)
   - **Impact:** Relative `/uploads/...` URLs return broken images/videos on static SPA hosting and fail Render persistence; production server refuses startup without Cloudinary or explicit local override.
   - **Recommended Solution:** Provision Cloudinary demo/staging account, run media migration against the staging Atlas database, and populate cover media for all published demo destinations.
   - **Effort:** Small | **Blocks Client Demo:** **YES**

3. **P0-SEC-01 — Check Parent Hotel Published Status in Public Room Queries**
   - **Files:** `apps/server/src/modules/hotels/hotel.service.ts` (`listRooms`, `getRoomById`), `apps/server/src/modules/hotels/__tests__/room.service.test.ts`
   - **Impact:** Published rooms under a `draft` or `archived` hotel can still be read via public room endpoints.
   - **Recommended Solution:** Verify `Hotel.exists({ _id: hotelId, status: 'published' })` (or `findOne` in `listRooms` / `getRoomById`) and throw `NotFoundError` when parent hotel is unpublished/missing, updating unit test mocks accordingly.
   - **Effort:** Small | **Blocks Client Demo:** **YES**

4. **P0-SEC-02 — Schedule Breaking `zod` v4 Upgrade (Post-Demo or Planned Security Sprint)**
   - **Files:** `package.json`, `package-lock.json`, `packages/validation/*`, `apps/server/*`
   - **Impact:** `1` high production vulnerability (`GHSA-mrhx-c7xc-m3w5` DoS on oversized constrained collections; mitigated partially by 10 MB body limit and Zod field bounds).
   - **Recommended Solution:** Evaluate and upgrade `zod` v3 -> v4 cleanly (`zod@4.6.7+`) without `--force`, re-running full tests/typecheck.
   - **Effort:** Medium | **Blocks Client Demo:** **No** (not exploited under small demo payloads if strictly rate-limited, though track immediately post-demo).

### P1 — Must Fix Before Client Demo
5. **P1-QA-01 — Complete Live Browser & Mobile QA Pass (Client + Admin)**
   - **Files/Targets:** `http://localhost:5173`, `http://localhost:5174` (desktop `1280x800` & mobile `390x844`)
   - **Impact:** Currently unverified in a live browser (`DevToolsActivePort` missing). Visual glitches, console warnings, and Admin authenticated flows remain unconfirmed end-to-end.
   - **Recommended Solution:** Enable Chrome remote debugging, verify all Client routes, Admin login/CRUD flows, empty/error states, and mobile navigation with 0 console/network errors.
   - **Effort:** Small | **Blocks Client Demo:** **YES**

6. **P1-UI-01 — Fix Remaining `text-primary` Dark-Contrast Bugs on `#051124`**
   - **Files:** `apps/client/src/features/trip-planning/components/steps/TravelStyleStep.tsx:40`, `TripReview.tsx:139`, `TripProgress.tsx:22,52,61`
   - **Impact:** Selected travel-style cards, step labels, and confirmation icons render dark navy `#0C2340` text/icons on dark `#051124` backgrounds (nearly invisible in Build My Trip).
   - **Recommended Solution:** Replace `text-primary` / `border-primary` / `bg-primary/10` with `text-accent` / `border-accent` / `bg-accent/10` (matching `BudgetStep.tsx`).
   - **Effort:** Small | **Blocks Client Demo:** **YES**

7. **P1-API-01 — Fix Broken Geo Endpoints (`/hotels|places/countries|regions`) & Admin Refresh Exclusion**
   - **Files:** `apps/client/src/features/hotels/api/hotel.api.ts`, `apps/client/src/features/places/api/place.api.ts`, `apps/admin/src/features/hotels/api/hotel.api.ts`, `apps/admin/src/features/places/api/place.api.ts`, `apps/admin/src/lib/api-client.ts:30`
   - **Impact:** `hotelSlice`/`placeSlice` country & region loaders hit 404 endpoints; `admin/lib/api-client.ts:30` does not exclude `/auth/admin/login` in `isRefreshRequest`.
   - **Recommended Solution:** Point `listCountries`/`listRegions` to `/destinations/countries` and `/destinations/regions` (or remove unused create helpers in hotels/places APIs) and update `isRefreshRequest` to match `/auth/admin/login`.
   - **Effort:** Small | **Blocks Client Demo:** **YES** (blocks Hotels/Places & admin auth hygiene)

8. **P1-SEC-03 — Escape `$regex` User Input in Employee Search**
   - **Files:** `apps/server/src/modules/users/user.service.ts:71-77`
   - **Impact:** Malformed regex characters or ReDoS strings in `?search=` can error or slow MongoDB queries.
   - **Recommended Solution:** Escape regex metacharacters (`search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')`) before constructing `$regex`.
   - **Effort:** Small | **Blocks Client Demo:** **No** (staff-only route, but quick 5-line fix recommended pre-demo).

### P2 — Recommended Before Demo
9. **P2-DATA-01 — Seed Curated Demo Content (Published Destination Photos, Optional Hotels/Places)**
   - **Files:** Staging MongoDB (`aurevia_dev` / Atlas), Admin Portal CRUD
   - **Impact:** Currently 6 of 7 published destinations lack images (`media: []`), and Hotels/Places/Rooms have `0` records.
   - **Recommended Solution:** Add authentic high-res images for all published destinations in staging; decide whether Client Demo scope is Destinations + Inquiry Lead Generation (keep `Stays`/`Experiences` as `Soon`) OR populate demo Hotels/Places + mount `/hotels` & `/places` routes in `apps/client/src/app/router.tsx`.
   - **Effort:** Medium | **Blocks Client Demo:** Content-dependent

10. **P2-PERF-01 — Split Client Vendor Bundle (`>500 kB` Warning)**
    - **Files:** `apps/client/vite.config.ts`
    - **Impact:** Single `504.85 kB` JS entry bundle increases initial load time on mobile networks.
    - **Recommended Solution:** Configure `build.rollupOptions.output.manualChunks` for React/Redux/Framer Motion/Router vendors.
    - **Effort:** Small | **Blocks Client Demo:** **No**

### P3 / P4 / P5 — Can Be Deferred Post-Demo
- **P3:** Clean up unused client components (`BudgetSection.tsx`, `HowItWorks.tsx`, `SignaturePackages.tsx`) and resolve ESLint warnings (`no-explicit-any`, React hook deps/set-state warnings). *(Small–Medium)*
- **P4:** Implement SMTP email delivery for `forgotPassword` (`auth.service.ts:460`), AI itinerary assistant backend, Razorpay payment gateway, real package booking flows, and WhatsApp notifications. *(Large)*
- **P5:** International destinations, multi-currency pricing (beyond INR `₹`), and native mobile apps. *(Large)*

---

## 12. Recommended Deployment Strategy (Safe Client Demo Architecture)

1. **Managed Database:** Provision MongoDB Atlas (`M0`/`M10` staging cluster), create dedicated demo/staging DB credentials (never reuse local dev secrets), and import curated destinations + staff accounts (change demo passwords before sharing).
2. **Same-Site Routing or Custom Domain (Strongly Preferred):** Host Client (`www.demo.aurevia.com`), Admin (`admin.demo.aurevia.com`), and Backend (`api.demo.aurevia.com`) under one root domain over HTTPS (`REFRESH_COOKIE_SECURE=true`, `REFRESH_COOKIE_SAMESITE=lax` with `REFRESH_COOKIE_DOMAIN=.demo.aurevia.com`, OR proxy `/api` & `/uploads` on the same origin) so modern browsers never block refresh cookies as third-party cookies. If using default `.onrender.com` URLs temporarily, test incognito/Safari/Chrome with `REFRESH_COOKIE_SAMESITE=none` & `REFRESH_COOKIE_SECURE=true`.
3. **Cloud Media:** Configure `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` on the backend service and upload/migrate all demo assets to HTTPS Cloudinary URLs.
4. **Scoped Demo Boundaries:** Keep unfinished sections (`Signature Packages`, `Stays`, `Experiences` if unpopulated) clearly labeled `Coming Soon` so the client sees an intentional luxury MVP focused on **Destination Discovery, Custom Trip Builder Lead Capture, Customer Auth, and Admin CMS/CRM**.

---

## 13. Rollback and Recovery Plan

- **Code Rollback:** Commit or tag the verified local state before applying pre-demo fixes (`P0-DEPLOY-01`, `P0-SEC-01`, `P1-UI-01`, `P1-API-01`). In Render/static hosting, revert to the previous passing build/deployment snapshot via dashboard (`Manual Deploy` of prior commit) if any regression occurs.
- **Database Backup & Recovery:** Maintain the verified local snapshot at `D:\Antigravity-Backup\mongodb-data-backup-2026-12-02` untouched; take a fresh `mongodump` of `aurevia_dev` and Atlas before migrating/updating demo records. Never run `seed.ts` against a populated production database without verifying `SEED_DEFAULT_PASSWORD` and backup availability.
- **Zero-Downtime Demo Fail-Safe:** Disable self-registration or tighten `RATE_LIMIT_MAX_REQUESTS` if unexpected traffic occurs; if Cloudinary fails during demo, temporarily keep `MEDIA_STORAGE_PROVIDER=local` only on persistent disk or verify HTTPS assets beforehand.

---

## 14. Final Recommendation

**Verdict: `NOT READY — CRITICAL BLOCKERS REMAIN`**

While the core application passes **ESLint (`0` errors)**, **TypeScript (`0` errors)**, **375/375 automated tests**, and **all 5 workspace builds** locally, deploying the current `feature/destination-foundation` build to public client-demo hosting as-is would suffer **refresh-cookie auth failure on separate origins**, **broken `/uploads/...` images**, **missing proxy IP trust for rate limits**, **dark-contrast UI bugs in Build My Trip**, **public room leakage under unpublished parent hotels**, and **zero live browser QA verification**.

**Safest Next Action:** Approve a focused pre-demo hardening pass covering `P0-DEPLOY-01` (`trust proxy` + cookie config), `P0-SEC-01` (parent hotel published check), `P1-UI-01` (`text-primary` contrast fixes), `P1-API-01` (geo API paths + admin `isRefreshRequest`), `P1-SEC-03` (`$regex` escape), and live Chrome DevTools QA (`P1-QA-01`), followed by Cloudinary media setup (`P0-DEPLOY-02`) before deploying the staging client demo.
