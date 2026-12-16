# Aurevia Travels — Complete Project Health Audit

**Audit Date:** 2026-12-02  
**Project Root:** `E:\Aurevia-Travels`  
**Git Branch:** `feature/destination-foundation` (49 modified tracked files, 10 untracked entries in working tree)  
**Audit Mode:** Strictly Read-Only (No source code, config, dependency, or database modifications performed)

---

## 1. Executive Summary

Aurevia Travels is structured as a modular npm-workspaces TypeScript monorepo (`apps/client`, `apps/admin`, `apps/server`, `packages/shared-types`, `packages/validation`). The core foundation — Express v4 backend, Mongoose schemas with indexing, Zod validation shared across client/admin/server, JWT + SHA-256 rotated refresh-token auth, RBAC permissions, destination/media management, and lead inquiry capture + lifecycle state machine — compiles cleanly (`tsc`), passes all `341` automated tests across `32` test files, and builds cleanly for production.

However, the project is **not yet commercially ready** as an end-to-end luxury travel booking platform. Several customer-facing modules (`hotels`, `places`) exist on disk without router wiring and contain broken `/hotels/countries` & `/places/countries` API endpoints; the Admin portal allows `customer`-role accounts through `login`; `apps/client` lacks session rehydration (`initAuth` / `/auth/me`) on page reload; `forgotPassword` has a `// TODO` instead of SMTP/email delivery; `npm run lint` fails because `eslint` is missing; public room endpoints leak non-published rooms; `apps/client` has accessibility (`<button><Link>`) and dark-on-dark (`text-primary`) contrast defects; and core travel commerce features (Packages, Cabs, Bookings, Payments, Reviews, Notifications, AI Itineraries) have only enum/permission scaffolding or homepage placeholders.

### 2. Overall Project Health

| Domain | Health Rating | Summary |
|---|---|---|
| **Architecture & Monorepo** | **GOOD** | Clean npm workspaces, shared `@aurevia/shared-types` & `@aurevia/validation`, strong ADR/architecture docs. |
| **Client (`apps/client`)** | **PARTIAL** | Homepage, Destinations, Destination Detail, Build My Trip, Auth UI work; `hotels`/`places` unrouted; `Button asChild` invalid DOM; missing session persistence on refresh; dead journal/nav links. |
| **Admin (`apps/admin`)** | **PARTIAL / AT RISK** | Dashboard, Destinations, Inquiries, Employees, Roles functional; `hotel.api.ts` & `place.api.ts` call non-existent `/hotels|places/countries|regions`; no server/client check blocking `customer` login into Admin. |
| **Server (`apps/server`)** | **GOOD (with targeted gaps)** | Clean layered routes/controllers/services/models, Helmet, CORS, origin/CSRF checks, Multer magic-byte check; public `/rooms` missing `status: 'published'` filter; unescaped `$regex` in `user.service.ts`; unimplemented `forgotPassword` email dispatch. |
| **MongoDB (`aurevia_dev`)** | **HEALTHY** | Windows service `MongoDB` (`v8.2.6`) running locally on `127.0.0.1:27017` using `D:\Program Files\MongoDB\Server\8.2\data`; 0 orphan documents across 8 collections; all 9 users have active bcrypt hashes. |
| **Security & Dependencies** | **NEEDS ATTENTION** | Strong auth/CSRF primitives, but `npm audit` reports **20 vulnerabilities (5 moderate, 9 high, 6 critical)**; missing auth-route brute-force limiter; customer email PII logged in `inquiry.service.ts`. |
| **Build & Quality Gates** | **PARTIAL** | `typecheck`: PASS; `test`: PASS (341/341); `build`: PASS (client main chunk 504.42 kB > 500 kB warning); `lint`: FAIL (`eslint` not installed). |

---

## 3. Project Structure Audit (Phase 1)

### 3.1 Monorepo Layout
- **Root (`E:\Aurevia-Travels`)**: `.env.example`, `.gitignore`, `.prettierrc`, `commitlint.config.cjs`, `package.json`, `package-lock.json`, `README.md`, `render.yaml`, `tsconfig.base.json`, `tree.txt`, `apps/`, `packages/`, `docs/`, `scripts/`, `uploads/`.
- **Apps**:
  - `apps/client`: React 19 / Vite 6 / Tailwind 3 / Redux Toolkit SPA (port `5173`). Features: `auth`, `destinations`, `home`, `hotels` *(unrouted)*, `places` *(unrouted)*, `trip-planning`.
  - `apps/admin`: React / Vite 6 / Tailwind 3 / Redux Toolkit SPA (port `5174`). Features: `auth`, `dashboard`, `destinations`, `employees`, `hotels`, `inquiries`, `places`.
  - `apps/server`: Node.js (`>=20`, running `v22.12.0`), TypeScript ESM Express 4 + Mongoose 8 API (port `5000`). Modules: `auth`, `dashboard`, `destinations`, `health`, `hotels`, `inquiries`, `places`, `users`.
- **Shared Packages**:
  - `packages/shared-types` (`@aurevia/shared-types`): Enums/permissions (`roles.ts`), API response contracts (`response.ts`), domain interfaces (`user`, `destination`, `place`, `hotel`, `room`, `inquiry`, `dashboard`, `trip-planning`).
  - `packages/validation` (`@aurevia/validation`): Zod schemas (`auth`, `destination`, `employee`, `hotel`, `inquiry`, `media`, `place`, `room`, `trip-planning`).
- **Documentation (`docs/`)**: `adr/001-003`, `api/conventions.md`, `architecture/{overview,backend,frontend,database,security}.md`, `guides/{development,getting-started,git-workflow}.md`, `testing.md`.
- **Package Manager & Scripts**: npm workspaces (`"workspaces": ["packages/*", "apps/*"]`). Root scripts: `dev`, `dev:server`, `dev:client`, `dev:admin`, `dev:all`, `build`, `lint`, `format`, `format:check`, `typecheck`, `test`, `seed`, `prepare`.
- **Modularity Assessment**: Genuinely modular for future onboarding (clear feature slices, shared contract packages, centralized error/response envelope).
- **Abandoned / Unused / Missing Items**:
  - **Missing ESLint binary & config** (`package.json` defines `"lint": "eslint . --ext .ts,.tsx"`, but no `eslint` dependency or `.eslintrc` exists). *(Severity: MEDIUM)*
  - **Unrouted Client Modules**: `apps/client/src/features/hotels/*` and `apps/client/src/features/places/*` exist and are wired in `apps/client/src/store/index.ts`, but omitted from `apps/client/src/app/router.tsx`. *(Severity: HIGH)*
  - **Unused Client Home Components**: `BudgetSection.tsx`, `SignaturePackages.tsx`, `HowItWorks.tsx`, `WhyAurevia.tsx` in `apps/client/src/features/home/components/` are not imported in `HomePage.tsx`. *(Severity: LOW)*
  - **Root `uploads/` vs `apps/server/uploads/`**: Empty root `uploads/` exists alongside `apps/server/uploads/aurevia`. *(Severity: LOW)*

---

## 4. Client Application Audit (`apps/client`, Phase 2)

| Feature / Area | Status | Evidence & Findings | Severity | Recommended Action |
|---|---|---|---|---|
| **Startup & Vite Config** | **COMPLETE** | Live on `http://localhost:5173` (HTTP `200`). `vite.config.ts` proxies `/api` & `/uploads` to `http://localhost:5000`. | — | — |
| **Routing & Navigation** | **PARTIAL** | `router.tsx` only routes `/`, `/destinations`, `/destinations/:slug`, `/build-my-trip`, `/auth/login`, `/auth/register`, catching `*` → `/`. `HotelsPage`, `HotelDetailPage`, `PlacesPage`, `PlaceDetailPage` exist on disk but are unrouted. | **HIGH** | Register `/hotels`, `/hotels/:slug`, `/places`, `/places/:slug` or move unfinished modules behind feature flags. |
| **Homepage** | **PARTIAL** | Renders 13 sections cleanly with smooth Framer Motion animations (`HomePage.tsx`). `HeroSection` + `FeaturedDestinations` both dispatch `fetchDestinations` into the same Redux `destinations` array, causing a race where `limit: 4` can overwrite `limit: 50` in the Hero dropdown. `TravelInspiration` "Read The Journal" buttons and cards have `cursor-pointer` but no click/link handlers. | **MEDIUM** | Separate `featuredDestinations` state from `destinations` list; convert static journal cards/buttons to `<span aria-disabled="true">` or route to real pages. |
| **Navbar & Footer** | **PARTIAL** | Responsive desktop/mobile header (`Header.tsx`), ESC & click-outside handling, account menu. "Stays", "Experiences", "Packages" and most footer links are static `"Soon"` placeholders. | **LOW** | Wire links as modules launch; maintain accurate status badges. |
| **Destinations & Detail Pages** | **COMPLETE** | `DestinationsPage.tsx` (search debounce, Country → Region cascade, pagination, loading/empty/error states) and `DestinationDetailPage.tsx` (SEO tags, gallery filter all/image/video, keyboard lightbox, `PlanMyTripModal`) work end-to-end. | — | — |
| **Packages / Experiences / About / Contact** | **MISSING** | No `/packages`, `/experiences`, `/about`, or `/contact` routes or pages exist; footer and header show `"Soon"`. | **MEDIUM** | Implement dedicated `/about`, `/contact`, `/packages`, `/experiences` pages in P2/P3. |
| **Hotels & Places Client Pages** | **BROKEN** | Unrouted in `router.tsx`; `client/src/features/hotels/api/hotel.api.ts` and `place.api.ts` call `/hotels/countries`, `/hotels/regions`, `/places/countries`, `/places/regions` (404 on backend); `HotelsPage`/`PlacesPage` pass `regionId` into `destinationId` query param (`HotelsPage.tsx:43`). | **HIGH** | Fix API calls to use `/destinations/countries` & `/destinations/regions`, fix filter field mapping, and wire routes. |
| **Build My Trip Wizard & Forms** | **PARTIAL** | 6-step flow (`DestinationStep` → `DatesStep` → `TravelersStep` → `BudgetStep` → `TravelStyleStep` → `TripReview`) validates via `tripPlanningRequestSchema` & `createInquirySchema` and posts to `POST /api/v1/inquiries`. However: `DestinationStep.tsx:73` & `FeaturedDestinations.tsx:76` display raw `d.region` ObjectId string; `TravelStyleStep.tsx:40` & `TripReview.tsx:139` use `text-primary` (dark navy `#0B2345`) on `#051124` background. | **HIGH** | Map region IDs to region names; replace `text-primary`/`bg-primary` on dark sections with `text-accent`/`bg-accent`. |
| **Customer Authentication Integration** | **PARTIAL** | Login & Register work against `/api/v1/auth/login` & `/register`, and 401 refresh queuing works in `api-client.ts`. However, `authSlice.ts` has no `initAuth` / `/auth/me` call on app boot, and `refreshAccessToken.fulfilled` does not restore `user` — reloading the browser loses customer session state. No forgot-password route exists in `apps/client`. | **HIGH** | Add `initAuth` thunk calling `/auth/refresh` + `/auth/me` on boot (matching `apps/admin`), and add forgot/reset password client pages. |
| **Accessibility** | **BROKEN** | `apps/client/src/components/ui/Button.tsx:44-52` accepts `asChild` prop but ignores it, rendering `<button><a href="...">` inside `HeroSection`, `LeadConversion`, `BuildYourJourney`, `FeaturedDestinations`, and `FinalCTA` (invalid nested interactive elements). | **HIGH** | Implement Radix `Slot` (or polymorphic `asChild` render) in `Button.tsx`. |
| **SEO & Metadata** | **COMPLETE** | `apps/client/index.html` includes `Playfair Display`, `Inter`, `Outfit`, `<meta name="theme-color" content="#0B2345">`, SVG favicon, `manifest.json`, `robots.txt`, Open Graph, Twitter cards, and dynamic titles/descriptions in `HomePage`, `DestinationsPage`, `DestinationDetailPage`, `BuildMyTripPage`. | — | — |
| **Console / Runtime Verification** | **NOT TESTED** | Live HTTP 200 verified on `:5173`; full headless browser console sweep was not executed in this read-only pass (note `api-client.ts` + unit tests passed). | — | Run Playwright/CDP browser smoke test after fixing `Button` & auth `initAuth`. |

---

## 5. Admin Application Audit (`apps/admin`, Phase 3)

| Feature / Area | Status | Evidence & Findings | Severity | Recommended Action |
|---|---|---|---|---|
| **Startup & Routing** | **COMPLETE** | Live on `http://localhost:5174` (HTTP `200`). Lazy routes under `ProtectedRoute` + `AdminShell`, `initAuth()` session bootstrap on mount, `auth:unauthorized` listener. | — | — |
| **Auth & Admin Role Gate** | **BROKEN** | `authSlice.ts` (`loginUser` / `initAuth`) accepts **any** authenticated user without verifying an internal role (`role !== 'customer'`). Server `POST /api/v1/auth/login` also permits `customer` login. A customer logging into Admin enters `AdminShell` before individual endpoints return `403`. | **CRITICAL** | Enforce internal-role / `dashboard:read` check in Admin login/init guard AND add portal scope or admin-login validation on backend. |
| **Dashboard & Statistics** | **COMPLETE** | `DashboardPage.tsx` integrates `GET /api/v1/dashboard/overview`, displays destination status counts & recent activity, handles empty/error states, and checks permissions. | — | Extend dashboard metrics to include inquiry counts, hotel/place/room totals. |
| **User / Employee Management & Roles** | **COMPLETE** | `EmployeesPage.tsx`, `CreateEmployeeModal.tsx`, `RolesPage.tsx` integrate `/api/v1/users`; server enforces `USERS_READ/CREATE/UPDATE` and `checkHierarchy` + super-admin protection. *(Note: UI lacks an inline Edit Employee modal for updating role/department after creation, even though backend `PATCH /api/v1/users/:id` exists.)* | **LOW** | Add Employee Edit modal in `EmployeesPage.tsx` wired to `employeeApi.updateEmployee`. |
| **Destination CRUD & Media** | **COMPLETE** | `DestinationListPage.tsx`, `DestinationFormPage.tsx`, `MediaManager.tsx`, `DeleteConfirmModal.tsx` support search, status/country/region cascade filters, pagination, Zod validation, archive, media upload/reorder/primary/delete. | — | — |
| **Country & Region Management** | **PARTIAL** | Backend `GET/POST /api/v1/destinations/countries` & `/regions` exist; Admin UI has dropdowns in `DestinationFormPage` but **no UI page or modal** to create/manage Countries or Regions. | **MEDIUM** | Add Country & Region management modal or dedicated `/geography` admin view. |
| **Hotel & Room Management** | **BROKEN** | `HotelListPage`, `HotelFormPage`, `RoomsManager`, `RoomFormModal`, `MediaManager` exist, and server routes work. However, `apps/admin/src/features/hotels/api/hotel.api.ts:90-126` calls `/hotels/countries` & `/hotels/regions` (404!). `RoomsManager.tsx:42,72` uses `bg-indigo-600`/`text-indigo-600` instead of `#0B2345`. | **HIGH** | Point `listCountries`/`listRegions` in `hotel.api.ts` to `/destinations/countries` & `/destinations/regions` (or shared geography API) and fix button brand colors. |
| **Place Management** | **BROKEN** | `PlaceListPage`, `PlaceFormPage`, `MediaManager` exist, but `apps/admin/src/features/places/api/place.api.ts:90-126` calls `/places/countries` & `/places/regions` (404!). | **HIGH** | Point `listCountries`/`listRegions` in `place.api.ts` to `/destinations/countries` & `/destinations/regions`. |
| **Inquiry Management** | **COMPLETE** | `InquiryListPage.tsx` supports debounced search, status filter, pagination, detail drawer, transition validation (`INQUIRY_STATUS_TRANSITIONS`), optimistic concurrency (`expectedStatus`), and audit `statusHistory`. | — | — |
| **Package & Booking Management** | **MISSING** | Only permission constants (`QUOTATIONS_*`, `BOOKINGS_*`, `PAYMENTS_*`) exist in `packages/shared-types`; no Admin pages, slices, or server modules exist. | **HIGH** | Implement Packages & Bookings modules in P2. |
| **Server-Side Authorization Check** | **COMPLETE** | Verified across all Admin endpoints (`dashboard`, `destinations/admin`, `places/admin`, `hotels/admin`, `rooms` mutations, `users`, `inquiries` read/update): all enforce `authenticate` + `authorize(Permission.*)` on server. | — | — |

---

## 6. Server / Backend Audit (`apps/server`, Phase 4)

### 6.1 Architecture & Lifecycle Verification
- **Express & Security Middleware (`app.ts`)**: `requestId` → `helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } })` → `cors({ origin: env.corsOrigins, credentials: true })` → global `rateLimit` (`100` req / `15m`) → `express.json({ limit: '10mb' })` → `cookieParser()` → `pinoHttp` (ignores `/health`) → `/uploads` static serving → `/health` & `/api/v1/*` routes → `NotFoundError` 404 handler → centralized `errorHandler`.
- **Database & Graceful Shutdown (`database.ts`, `server.ts`)**: `validateEnv()` validates JWT secrets, cookie SameSite/Secure/domain PSL rules (`env.cookie.test.ts`), and production Cloudinary env; `connectDatabase()` uses `serverSelectionTimeoutMS: 5000`, `maxPoolSize: 50`; `SIGTERM`/`SIGINT` triggers `server.close()` + `disconnectDatabase()`.
- **Media Upload (`upload.ts`, `media/`)**: Multer memory storage (`15 MB` image / `100 MB` video / `120 MB` batch aggregate), extension/MIME allowlist + magic-byte signature validation (`checkFileSignature`), path-traversal guards in `local.ts`, Cloudinary fallback.
  - **Defect (`upload.ts:58`)**: `if (!buffer || buffer.length < 8) return true;` bypasses magic-byte validation for payloads `< 8` bytes; `image/avif` has no magic-byte check in `checkFileSignature`, falling through to `return true`. *(Severity: LOW)*

### 6.2 Complete API Endpoint Inventory

| Method | Endpoint | Purpose | Auth | Admin Auth (`Permission`) | Status |
|---|---|---|---|---|---|
| `GET` | `/health`, `/api/v1/health` | Liveness + Mongoose readyState (`503` if disconnected in non-test) | No | No | **Complete** |
| `POST` | `/api/v1/auth/register` | Register customer account (Zod validated, bcrypt 12, sets refresh cookie) | No | No | **Complete** |
| `POST` | `/api/v1/auth/login` | Login with email/password + `rememberMe` | No | No | **Complete** *(needs portal/rate-limit hardening)* |
| `POST` | `/api/v1/auth/refresh` | Atomic refresh token rotation with 2s grace period | Cookie + Origin/CSRF | No | **Complete** |
| `POST` | `/api/v1/auth/logout` | Clear refresh hashes & cookie | Origin/CSRF | No | **Complete** |
| `GET` | `/api/v1/auth/me` | Fetch current authenticated active user | JWT | No | **Complete** |
| `POST` | `/api/v1/auth/forgot-password` | Generate SHA-256 reset token (`1h` expiry) | No | No | **Partial** (`// TODO: Send email`) |
| `POST` | `/api/v1/auth/reset-password` | Reset password with token & revoke sessions | No | No | **Complete** |
| `GET` | `/api/v1/dashboard/overview` | Destination counts by status + 5 recent updates | JWT | `dashboard:read` | **Complete** |
| `GET` | `/api/v1/destinations` | List published destinations (paginated, text search, filters) | No | No | **Complete** |
| `GET` | `/api/v1/destinations/countries` | List active countries | No | No | **Complete** |
| `GET` | `/api/v1/destinations/regions` | List active regions (`?countryId=`) | No | No | **Complete** |
| `GET` | `/api/v1/destinations/:slug` | Get published destination by slug | No | No | **Complete** |
| `GET` | `/api/v1/destinations/admin` | List all destinations (all statuses) | JWT | `destinations:read` | **Complete** |
| `GET` | `/api/v1/destinations/admin/:id` | Get destination by ID (any status) | JWT | `destinations:read` | **Complete** |
| `POST` | `/api/v1/destinations` | Create destination | JWT | `destinations:create` | **Complete** |
| `POST` | `/api/v1/destinations/countries` | Create country | JWT | `destinations:create` | **Complete** |
| `POST` | `/api/v1/destinations/regions` | Create region | JWT | `destinations:create` | **Complete** |
| `PATCH` | `/api/v1/destinations/:id` | Update destination | JWT | `destinations:update` | **Complete** |
| `DELETE` | `/api/v1/destinations/:id` | Soft-archive destination | JWT | `destinations:archive` | **Complete** |
| `GET/POST/PATCH/DELETE` | `/api/v1/destinations/:destinationId/media*` | List, upload, upload-multiple, sign-upload, add, reorder, update, delete media | JWT | `destinations:*` | **Complete** |
| `GET` | `/api/v1/places`, `/places/:slug` | List/get published places | No | No | **Complete** |
| `GET/POST/PATCH/DELETE` | `/api/v1/places/admin*`, `/places*` | Admin list/get-by-id/create/update/archive places | JWT | `places:*` | **Complete** *(missing `ObjectId.isValid` on `getPlaceById`/update/archive)* |
| `GET/POST/PATCH/DELETE` | `/api/v1/places/:placeId/media*` | Place media CRUD & upload | JWT | `places:*` | **Complete** |
| `GET` | `/api/v1/hotels`, `/hotels/:slug` | List/get published hotels | No | No | **Complete** |
| `GET` | `/api/v1/hotels/:hotelId/rooms` | Public room list for a hotel | No | No | **Broken / Risk** *(does NOT filter `status: 'published'`!)* |
| `GET` | `/api/v1/rooms/:id` | Get room by ID | No | No | **Broken / Risk** *(does NOT filter `status: 'published'`!)* |
| `GET/POST/PATCH/DELETE` | `/api/v1/hotels/admin*`, `/hotels*`, `/hotels/:hotelId/rooms`, `/rooms/:id` | Admin hotel & room CRUD | JWT | `accommodations:*` | **Complete** *(uses `ACCOMMODATIONS_*` perms instead of `ROOMS_*`)* |
| `GET/POST/PATCH/DELETE` | `/api/v1/hotels/:hotelId/media*` | Hotel media CRUD & upload | JWT | `accommodations:*` | **Complete** |
| `GET/POST/PATCH` | `/api/v1/users`, `/users/:id`, `/users/:id/status` | Employee list/read/create/update/status with hierarchy checks | JWT | `users:*` | **Complete** *(missing `ObjectId.isValid` & regex escaping)* |
| `POST` | `/api/v1/inquiries` | Public trip inquiry creation (`10` req / `15m` IP rate limit) | No | No | **Complete** |
| `GET` | `/api/v1/inquiries`, `/inquiries/:id` | List & view inquiries | JWT | `leads:read` | **Complete** |
| `PATCH` | `/api/v1/inquiries/:id/status` | Update inquiry status (`INQUIRY_STATUS_TRANSITIONS` + optimistic concurrency) | JWT | `leads:update` | **Complete** |

---

## 7. MongoDB Database Audit (`aurevia_dev`, Phase 5)

- **Service & Listener**: Windows Service `MongoDB` (`MongoDB Server (MongoDB)`) running as `NT AUTHORITY\NetworkService`, bound exclusively to `127.0.0.1:27017` (`PID 5516`). Server version `8.2.6`, `dbPath: D:\Program Files\MongoDB\Server\8.2\data`.
- **Verified Backups**: `D:\Antigravity-Backup\mongodb-data-backup-2026-12-02` (`201.34 MB`, `58` `.wt` files + `journal/`) and `D:\Antigravity-Backup\mongod.cfg.bak`.
- **Collections, Counts & Indexes (`aurevia_dev`)**:
  - `countries`: `1` doc | Indexes: `_id_`, `code_1` (unique), `slug_1` (unique), `isActive_1`
  - `regions`: `2` docs | Indexes: `_id_`, `slug_1` (unique), `country_1_isActive_1`
  - `destinations`: `11` docs (`5` published+featured, `2` published+non-featured, `4` draft) | Indexes: `_id_`, `slug_1` (unique), `status_1_isFeatured_1_sortOrder_1`, `region_1_status_1`, text index on `name`/`description`/`tags`
  - `places`: `0` docs | Indexes: `_id_`, `slug_1` (unique), `destinationId_1_status_1`, text index on `name`/`description`
  - `hotels`: `0` docs | Indexes: `_id_`, `slug_1` (unique), `destinationId_1_status_1`, `placeId_1_status_1`, text index on `name`
  - `rooms`: `0` docs | Indexes: `_id_`, `hotelId_1_status_1`
  - `inquiries`: `32` docs (`30` `new`, `1` `contacted`, `1` `qualified`; `31` general/named without `destination` ObjectId, `0` dangling refs) | Indexes: `_id_`, `destination_1_status_1`, `email_1_createdAt_-1`
  - `users`: `9` docs (`8` seeded internal roles + `1` `customer`; **100% have `status: 'active'`, valid `$2a$`/`$2b$` bcrypt password hashes, and no legacy `isActive` field**) | Indexes: `_id_`, `email_1` (unique), `role_1`
- **Referential Integrity**: **0 orphan documents** detected across `regions → countries`, `destinations → regions`, `places → destinations`, `hotels → destinations/places`, `rooms → hotels`, and `inquiries → destinations`.
- **Seed & Migration Strategy**: `apps/server/scripts/seed.ts` is idempotent, requires non-default `SEED_DEFAULT_PASSWORD`, and enforces production/staging guards; `scripts/migrate-user-status.ts` backfills missing `status` on legacy users; `scripts/migrate-media-to-cloudinary.ts` migrates local uploads to Cloudinary.

---

## 8. Authentication & Authorization Audit (Phase 6)

### Root Cause Assessment for `401 AUTHENTICATION_ERROR: Invalid email or password`
Inspection of `packages/validation/src/auth.schema.ts`, `apps/server/src/modules/auth/auth.service.ts`, `apps/server/src/modules/users/user.model.ts`, `apps/server/scripts/seed.ts`, and live `aurevia_dev.users` shows:
1. **Password Hashing & Login Verification Code Are Consistent**:
   - `loginSchema` normalizes `email` (`toLowerCase().trim()`), matching `userSchema` (`lowercase: true, trim: true`).
   - `User.create(...)` hashes passwords once via `pre('save')` using `bcryptjs` (12 rounds), and subsequent `user.save()` calls on login (`lastLogin`, `refreshTokenHash`) skip re-hashing (`!this.isModified('password')`).
   - Verified in `aurevia_dev.users`: all 9 user documents have valid bcrypt hashes and `status: 'active'`.
2. **Primary Root Causes of the Historical `401` Error**:
   - **Historical Database State Mismatch**: Prior to recovering `D:\Program Files\MongoDB\Server\8.2\data`, the recreated local `C:\` MongoDB instance had an empty `users` collection (`0` user records) or missing seeded accounts, causing `User.findOne({ email, status: UserStatus.ACTIVE })` to return `null` and throw `AuthenticationError('Invalid email or password')`.
   - **Credential / Env Mismatch**: `apps/server/scripts/seed.ts` seeds accounts using `process.env.SEED_DEFAULT_PASSWORD` from `apps/server/.env` (which uses a custom local password rather than `.env.example`'s `change-me-locally`), so attempting login with an assumed default or wrong password yields `401 AUTHENTICATION_ERROR`.
   - **Code-Level Edge Case (`auth.service.ts:148, 215, 414`)**: `User.findOne({ email, status: UserStatus.ACTIVE })` requires the `status` field to exist on disk (`'active'`). Any legacy document migrated without running `npm run migrate:user-status` (missing `status`) will fail login even though Mongoose schema specifies `default: UserStatus.ACTIVE` (defaults apply on document creation, not query filters).
3. **Authorization Gaps Found**:
   - **Admin Portal Customer Access (`HIGH` / `CRITICAL`)**: Neither `POST /api/v1/auth/login` nor `apps/admin` (`loginUser`, `initAuth`, `ProtectedRoute`) blocks `role === 'customer'` from logging into the Admin Portal UI.
   - **Forgot Password Delivery (`HIGH`)**: `auth.service.ts:430` has `// TODO: Send email with resetToken`; password reset tokens are stored in MongoDB without emailing the user.

---

## 9. API Integration Matrix (Phase 7)

Both `apps/client` (`:5173`) and `apps/admin` (`:5174`) configure Axios with `baseURL: resolveApiBaseUrl(VITE_API_BASE_URL) || '/api/v1'`, `withCredentials: true`, and `X-Requested-With: XMLHttpRequest`, proxied via Vite `/api` & `/uploads` → `http://localhost:5000`. CORS allowlist in `apps/server/.env` allows `http://localhost:5173,http://localhost:5174`.

| Frontend App & Module | Calls Endpoint(s) | Status | Notes |
|---|---|---|---|
| **Client — Auth** (`auth.api.ts`) | `POST /auth/login`, `/register`, `/refresh`, `/logout`, `GET /auth/me` | **PARTIAL** | Endpoints match, but `me` and `refresh` on app mount are never wired in `authSlice.ts` / `router.tsx`. |
| **Client — Destinations** (`destination.api.ts`) | `GET /destinations`, `/destinations/:slug`, `/destinations/countries`, `/destinations/regions` | **CONNECTED** | Verified live HTTP `200`. |
| **Client — Trip Planning / Modal** | `POST /inquiries` | **CONNECTED** | Validated by shared `createInquirySchema`. |
| **Client — Hotels** (`hotel.api.ts`) | `GET /hotels`, `/hotels/:slug`, `/hotels/:id/rooms`, ❌ `/hotels/countries`, ❌ `/hotels/regions` | **BROKEN** | Unrouted in `router.tsx`; `/hotels/countries` & `/hotels/regions` return `404`; `HotelsPage` passes `regionId` as `destinationId`. |
| **Client — Places** (`place.api.ts`) | `GET /places`, `/places/:slug`, ❌ `/places/countries`, ❌ `/places/regions` | **BROKEN** | Unrouted in `router.tsx`; `/places/countries` & `/places/regions` return `404`; `PlacesPage` passes `regionId` as `destinationId`. |
| **Admin — Auth** (`auth.api.ts`) | `POST /auth/login`, `/refresh`, `/logout`, `/forgot-password`, `/reset-password`, `GET /auth/me` | **CONNECTED** | Missing internal-role restriction on Admin portal login. |
| **Admin — Dashboard** (`dashboard.api.ts`) | `GET /dashboard/overview` | **CONNECTED** | Enforces `dashboard:read`. |
| **Admin — Destinations** (`destination.api.ts`) | `/destinations/admin*`, `/destinations/countries`, `/regions`, `/destinations/:id/media*` | **CONNECTED** | Full CRUD + media upload/reorder working. |
| **Admin — Hotels & Rooms** (`hotel.api.ts`) | `/hotels/admin*`, `/hotels/:id/rooms`, `/rooms/:id`, `/hotels/:id/media*`, ❌ `/hotels/countries|regions` | **PARTIAL / BROKEN** | Hotel/Room CRUD endpoints match, but `listCountries`/`createCountry`/`listRegions`/`createRegion` hit non-existent `/hotels/countries|regions`. |
| **Admin — Places** (`place.api.ts`) | `/places/admin*`, `/places/:id/media*`, ❌ `/places/countries|regions` | **PARTIAL / BROKEN** | Place CRUD endpoints match, but country/region helpers hit non-existent `/places/countries|regions`. |
| **Admin — Inquiries** (`inquiry.api.ts`) | `GET /inquiries`, `GET /inquiries/:id`, `PATCH /inquiries/:id/status` | **CONNECTED** | Optimistic concurrency (`expectedStatus`) + audit trail verified. |
| **Admin — Employees** (`employee.api.ts`) | `GET /users`, `GET /users/:id`, `POST /users`, `PATCH /users/:id`, `PATCH /users/:id/status` | **CONNECTED** | `PATCH /users/:id` endpoint exists on backend, unused in UI modal. |

---

## 10. UI / Branding Audit (Phase 8)

- **Brand Alignment (`#0B2345` Navy & `#D4AF37` Champagne Gold)**:
  - **Client (`apps/client`)**: `tailwind.config.ts` defines `navy: '#0B2345'`, `gold: '#D4AF37'`, `ivory: '#FAF8F5'`, and `Playfair Display` + `Inter` + `Outfit` fonts. Most homepage sections (`HeroSection`, `ValueStrip`, `FeaturedDestinations`, `ServicesSection`, `SignatureJourneys`, `NoDeadEndSection`, `FinalCTA`) match the dark luxury navy + gold aesthetic.
  - **Admin (`apps/admin`)**: Sidebar and primary buttons consistently use `#0B2345` and `#D4AF37` badges on clean light `slate-50` workspaces.
- **Inconsistencies & Unfinished Visuals**:
  1. **`text-primary` on Dark Navy Contrast Bug (`HIGH`)**: In `apps/client/src/styles/index.css`, `--primary` is Dark Navy (`215 72% 16%`) while `--accent` is Gold (`46 65% 52%`). `TravelStyleStep.tsx:40` (selected travel style state), `TripReview.tsx:138-139` (success icon), `BudgetSection.tsx:27,51`, `SignaturePackages.tsx:22,42`, `HowItWorks.tsx:18,30`, and `WhyAurevia.tsx:34` use `text-primary` / `bg-primary` on `#051124`, producing dark navy text on dark navy surfaces.
  2. **Admin Font & Asset Discrepancy (`LOW`)**: `apps/admin/index.html` omits `Playfair Display` (declared in `apps/admin/tailwind.config.ts`) and lacks a favicon; `RoomsManager.tsx:42,72` uses default Tailwind `bg-indigo-600` / `text-indigo-600` instead of `#0B2345`.
  3. **External Stock Imagery (`MEDIUM`)**: `apps/client/src/config/images.ts` relies on hardcoded external Unsplash URLs (`images.unsplash.com`).
  4. **Unfinished UI Surfaces (`LOW`)**: Multiple `"Soon"` navigation/footer badges (`Header.tsx`, `Footer.tsx`) and unclickable journal cards (`TravelInspiration.tsx`).

---

## 11. Security & Performance Audit (Phase 9)

### 11.1 Confirmed Vulnerabilities & Defects
1. **[HIGH] Unfiltered Public Room Endpoints (`apps/server/src/modules/hotels/hotel.routes.ts:24`, `room.routes.ts:11`, `hotel.service.ts:118-137`)**: `GET /api/v1/hotels/:hotelId/rooms` and `GET /api/v1/rooms/:id` do not force `status: 'published'`, allowing unauthenticated callers to view `draft` or `archived` rooms (and pass `?status=draft` on public route).
2. **[HIGH] Known Dependency Vulnerabilities (`npm audit`)**: `20` vulnerabilities (`5` moderate, `9` high, `6` critical), including critical advisories in `cross-spawn` (command injection on Windows), `proxy-addr` (IP spoofing in `express` rate-limiter IP parsing), `shell-quote`, and `tinypool`, plus high advisories in `mongoose` (`8.0.0 - 8.24.6` filter/prototype advisories), `multer` (`2.0.0 - 2.4.0` DoS), `body-parser`, `react-router`, `vite`, `zod`.
3. **[HIGH] Unescaped `$regex` Search Query (`apps/server/src/modules/users/user.service.ts:71-76`)**: Employee search passes raw `search` string directly into MongoDB `$regex`, enabling regex denial-of-service (ReDoS) or unhandled `500` errors on malformed regex tokens (unlike `inquiry.service.ts`, which properly escapes regex).
4. **[HIGH] Admin Login Does Not Restrict `customer` Role (`apps/admin/src/features/auth/store/authSlice.ts`, `apps/server/src/modules/auth/auth.service.ts`)**: Customers can obtain valid tokens via Admin `LoginPage` and pass `ProtectedRoute` into `AdminShell`.
5. **[MEDIUM] No Dedicated Auth Brute-Force Rate Limiting (`apps/server/src/modules/auth/auth.routes.ts`)**: `/login`, `/register`, `/forgot-password`, and `/reset-password` share only the global `100 req / 15 min` limiter instead of a strict auth limiter (such as `inquiryRateLimiter`'s `10 / 15 min`).
6. **[MEDIUM] PII Logged on Inquiry Submission (`apps/server/src/modules/inquiries/inquiry.service.ts:75-78`)**: `logger.info({ inquiryId, email: inquiry.email, ... })` writes customer email addresses to application logs.
7. **[LOW] Missing `ObjectId.isValid` Guards (`hotel.service.ts`, `place.service.ts`, `user.service.ts`)**: Non-ObjectId route `:id` params cause Mongoose `CastError` → `500 INTERNAL_ERROR` instead of `400 VALIDATION_ERROR`.
8. **[LOW] Upload Magic-Byte Bypass for `<8` Bytes & `.avif` (`upload.ts:57-96`)**: Files under 8 bytes or `.avif` files bypass signature checks.

### 11.2 Performance Findings
1. **[MEDIUM] Client Main Bundle > 500 kB (`apps/client/dist/assets/index-*.js`: `504.42 kB` / `163.60 kB` gzip)**: Triggers Vite chunk size warning; vendor libraries (React, Redux, Framer Motion, Axios, Lucide) are bundled into the entry chunk without `manualChunks`.
2. **[LOW] Duplicate On-Mount Fetch Race (`HeroSection.tsx` + `FeaturedDestinations.tsx`)**: Both components dispatch `fetchDestinations` on `/` mount with differing `limit` values (`50` vs `4`).
3. **[LOW] Missing `inquiries.status` Standalone Index (`inquiry.model.ts`)**: Indexes cover `{ destination: 1, status: 1 }` and `{ email: 1, createdAt: -1 }`, whereas Admin inquiry filtering primarily queries `{ status }` sorted by `createdAt: -1`.

### 11.3 Secrets & `.env` Hygiene
- `.gitignore` properly excludes `.env*` and `apps/server/backups/` / `apps/server/uploads/`.
- No real secrets were found committed in tracked code; `.env.example` uses safe `CHANGE_ME_*` placeholders.
- **Operational Note**: `apps/server/.env` has blank `CLOUDINARY_*` credentials (logs startup warning in development; `validateEnv()` intentionally blocks production startup unless `MEDIA_STORAGE_PROVIDER=local` or Cloudinary credentials are configured).

---

## 12. Build, Runtime & Quality Check Results (Phase 10)

| Check | Command | Result | Details |
|---|---|---|---|
| **Active Services** | `netstat` + HTTP checks | **ONLINE** | `mongod` (`v8.2.6`, PID `5516` on `127.0.0.1:27017`), Backend (`tsx watch`, PID `11696` on `:5000` + idle second watcher PID `12960`), Client Vite (`:5173`, PID `5992`), Admin Vite (`:5174`, PID `4576`). |
| **Backend Health** | `GET http://localhost:5000/api/v1/health` | **HTTP 200 OK** | `{"status":"ok","database":"connected","environment":"development"}`. |
| **TypeScript Check** | `npm run typecheck` | **PASS** | `shared-types`, `validation`, `admin`, `client`, `server` exited `0`. |
| **Automated Tests** | `npm test` | **PASS (341/341)** | `validation`: 35 (`1` file), `admin`: 31 (`4` files), `client`: 47 (`6` files), `server`: 228 (`21` files) — **32 test files passed**. |
| **Production Build** | `npm run build` | **PASS (with warning)** | All 5 workspaces built (`tsc` + `vite build`); `client` main chunk `504.42 kB` (>500 kB warning). |
| **ESLint Check** | `npm run lint` | **FAIL** | Exit code `1`: `'eslint' is not recognized as an internal or external command` (dependency & config missing). |
| **Security Audit** | `npm audit` | **20 VULNS** | `5` moderate, `9` high, `6` critical. |

---

## 13. Feature Completeness Matrix (Phase 11)

| # | Planned Feature | Classification | Evidence |
|---|---|---|---|
| 1 | **Destination discovery** | **Implemented and working** | `DestinationsPage.tsx`, `GET /api/v1/destinations`, `countries`, `regions`, search/filters/pagination (`7` published docs in DB). |
| 2 | **Destination details** | **Implemented and working** | `DestinationDetailPage.tsx`, `GET /api/v1/destinations/:slug`, SEO metadata, media gallery/lightbox, `PlanMyTripModal`. |
| 3 | **Travel packages** | **Not implemented** | Only `"Soon"` placeholders (`Header.tsx`, `SignaturePackages.tsx`); no package model, API, or routes. |
| 4 | **Custom trip builder** | **Implemented but incomplete** | 6-step `BuildMyTripPage` submits leads to `POST /api/v1/inquiries`; lacks dynamic itinerary/inventory generation, has `d.region` raw ID & `text-primary` visual bugs. |
| 5 | **Budget-based trip planning** | **Implemented but incomplete** | `BudgetStep` & Hero budget select feed inquiry submission, but no backend budget-matching engine or recommendations exist (`BudgetSection.tsx` says "Soon"). |
| 6 | **Hotel-only booking** | **Implemented but incomplete** | Backend Hotel/Room models & Admin UI exist (`0` docs in DB); Client `HotelsPage`/`HotelDetailPage` unrouted + `/hotels/countries` 404 + no booking/availability engine. |
| 7 | **Cab-only booking** | **Not implemented** | Only `TRANSPORTATION_*` permission constants in `roles.ts` and a static card in `ServicesSection.tsx`. |
| 8 | **Family packages** | **Not implemented** | Listed only as a `TravelStyleStep` tag and static card in unused `SignaturePackages.tsx`. |
| 9 | **Honeymoon packages** | **Not implemented** | Listed only as a `TravelStyleStep` tag and static card in unused `SignaturePackages.tsx`. |
| 10 | **Group packages** | **Not implemented** | Listed only as a `TravelStyleStep` tag and static card in unused `SignaturePackages.tsx`. |
| 11 | **Aurevia Signature Package** | **UI only** | Static promotional card (`SignatureJourneys.tsx`: *"Journeys Being Curated"*). |
| 12 | **AI-based customized itineraries** | **UI only** | Copy only (`ConciergeSection.tsx`, `WhyAurevia.tsx`); no AI integration or itinerary generator. |
| 13 | **Retreat and meditation experiences** | **UI only** | Listed under `SignatureExperiences.tsx` ("Wellness") and `EXPERIENCES_*` permission enums; no Experiences module. |
| 14 | **Tour guide services** | **UI only** | Static card in `ServicesSection.tsx` & `BuildYourJourney.tsx`; no guide model or API. |
| 15 | **Photography services** | **UI only** | Static card in `SignatureExperiences.tsx` & `BuildYourJourney.tsx`; no photography service module. |
| 16 | **Customer inquiries** | **Implemented and working** | End-to-end `POST /api/v1/inquiries` (`32` records in DB) + Admin `InquiryListPage` with transition matrix, audit history & concurrency control. |
| 17 | **Booking management** | **Not implemented** | Only `BOOKINGS_*` permission enums in `roles.ts`; no Booking schema, API, or Admin/Client UI. |
| 18 | **Payment integration** | **Not implemented** | Commented Razorpay vars in `.env.example` and `PAYMENTS_*` / `REFUNDS_*` permission enums only. |
| 19 | **Customer accounts** | **Implemented but incomplete** | Register/login/refresh/logout APIs work (`1` customer in DB), but `apps/client` lacks `initAuth` session persistence on refresh, customer profile/dashboard, and forgot-password UI. |
| 20 | **Admin management** | **Implemented but incomplete** | Dashboard, Destinations, Inquiries, Employees, Roles, Hotels, Places exist; broken `/hotels|places/countries|regions` APIs, missing Geography CRUD UI, and missing `customer`-role login block. |
| 21 | **Reviews and ratings** | **Not implemented** | No review/rating schema, API, or UI exists. |
| 22 | **Notifications** | **Not implemented** | No email/SMTP (`forgotPassword` has `// TODO: Send email`), SMS, or in-app notification service exists. |
| 23 | **WhatsApp integration** | **Not implemented** | No WhatsApp API, webhook, or chat widget exists. |
| 24 | **International destination readiness** | **Implemented but incomplete** | Data model supports `Country` → `Region` → `Destination`, and `currencies`/`multi-country` are cleanly separated, though `trip-planning.schema.ts` hardcodes `currency: z.literal('INR')` and `countries` only has India (`1` doc). |
| 25 | **Mobile application readiness** | **Implemented but incomplete** | Stateless REST JSON API (`/api/v1/*`) + JWT Bearer tokens exist, though refresh flow assumes HTTP-only cookies + browser `Origin`/`X-Requested-With` headers (mobile clients would need token-body refresh support). |

---

## 14. Critical Blockers, Technical Debt & Risks Summary

- **Critical Blockers (`CRITICAL`)**:
  1. **Admin Login Permits Customer Accounts** (`apps/admin/src/features/auth/store/authSlice.ts`, `apps/server/src/modules/auth/auth.service.ts`).
- **High-Priority Issues (`HIGH`)**:
  1. Broken `hotel.api.ts` & `place.api.ts` (Admin & Client) calling non-existent `/hotels|places/countries|regions`.
  2. Public room endpoints (`GET /api/v1/hotels/:hotelId/rooms`, `GET /api/v1/rooms/:id`) missing `status: 'published'` filter.
  3. Unrouted Client `HotelsPage` / `PlacesPage` modules + `HotelsPage`/`PlacesPage` passing `regionId` into `destinationId`.
  4. `Button.tsx` ignoring `asChild` (nested `<button><Link>` HTML/a11y failure).
  5. `apps/client` missing `initAuth` session restoration on reload + `forgotPassword` backend email unimplemented.
  6. Unescaped `$regex` in `user.service.ts` + 20 `npm audit` vulnerabilities (including `cross-spawn`, `proxy-addr`, `mongoose`, `multer`).
  7. Dark navy `text-primary` on dark `#051124` in `TravelStyleStep`, `TripReview`, `BudgetSection`, `SignaturePackages`, `HowItWorks`, `WhyAurevia`, and raw `d.region` ObjectId rendered in `DestinationStep` & `FeaturedDestinations`.
- **Technical Debt & Risks (`MEDIUM` / `LOW`)**:
  - Missing ESLint setup (`npm run lint` fails).
  - Duplicate `fetchDestinations` race on Client `HomePage`.
  - Missing `ObjectId.isValid` checks in `hotel.service.ts`, `place.service.ts`, `user.service.ts`.
  - Customer email PII logged in `inquiry.service.ts`.
  - Missing auth route brute-force rate limiter.
  - Client main JS chunk `504.42 kB` (>500 kB Vite threshold).
  - Idle duplicate `tsx watch` dev process (`PID 12960`) on host alongside active backend (`PID 11696`).

---

## 15. Prioritized Roadmap (Phase 13 — Do Not Execute Without Approval)

### P0 — Critical Blockers
| Task ID | Description | Dependencies | Complexity | Files / Modules Affected | Acceptance Criteria |
|---|---|---|---|---|---|
| **P0-01** | Block `customer` role from authenticating into Admin Portal (enforce internal-role check in `apps/admin` `authSlice`/`ProtectedRoute` and portal-aware check or dedicated `/auth/admin/login` on server). | None | **S** | `apps/admin/src/features/auth/store/authSlice.ts`, `apps/server/src/modules/auth/auth.service.ts` | Customer credentials rejected cleanly with clear 403/auth error on Admin portal; existing internal roles unaffected. |
| **P0-02** | Enforce `status: 'published'` on public `listRooms` and `getRoomById` (add separate admin room read/list handlers). | None | **S** | `apps/server/src/modules/hotels/hotel.service.ts`, `hotel.controller.ts`, `hotel.routes.ts`, `room.routes.ts` | Unauthenticated `GET /hotels/:id/rooms` & `/rooms/:id` return only `published` rooms; Admin sees all statuses. |
| **P0-03** | Run `npm audit fix` (and evaluate `mongoose`/`multer`/`express`/`react-router`/`vite` upgrades) + install/configure ESLint so `npm run lint` passes. | None | **M** | Root `package.json`, `package-lock.json`, `.eslintrc.*` | `npm audit` critical/high issues resolved or documented; `npm run lint` exits `0`. |

### P1 — Core Foundation
| Task ID | Description | Dependencies | Complexity | Files / Modules Affected | Acceptance Criteria |
|---|---|---|---|---|---|
| **P1-01** | Fix Admin & Client `hotel.api.ts` and `place.api.ts` to call `/destinations/countries` & `/destinations/regions`, and fix `HotelsPage`/`PlacesPage` filter parameter mismatch. | None | **S** | `apps/admin/src/features/{hotels,places}/api/*`, `apps/client/src/features/{hotels,places}/api/*`, `pages/*` | Country/region filters load HTTP `200` with zero 404s. |
| **P1-02** | Add `initAuth` (`/auth/refresh` + `/auth/me`) on `apps/client` boot and customer Forgot/Reset Password pages. | P4-01 (for email delivery) | **M** | `apps/client/src/features/auth/*`, `apps/client/src/app/router.tsx` | Logged-in customer remains signed in across browser refresh. |
| **P1-03** | Security hardening: escape `$regex` in `user.service.ts`, add `ObjectId.isValid` checks in `hotel`/`place`/`user` services, add strict `authRateLimiter` on `/auth/*`, remove email PII from `inquiry.service.ts` logs, and handle missing `status` safely in auth queries. | None | **M** | `apps/server/src/modules/{users,hotels,places,auth,inquiries}/*` | Malformed IDs/regex return `400` instead of `500`; auth routes rate-limited; zero PII in logs. |
| **P1-04** | Fix Client `Button` `asChild` implementation (`@radix-ui/react-slot`), replace `text-primary` on dark backgrounds with `text-accent`, resolve `d.region` ObjectId to region name in `DestinationStep` & `FeaturedDestinations`, and split `featuredDestinations` Redux state from `destinations` search state. | None | **M** | `apps/client/src/components/ui/Button.tsx`, `TravelStyleStep.tsx`, `TripReview.tsx`, `DestinationStep.tsx`, `FeaturedDestinations.tsx`, `destinationSlice.ts` | Zero nested `<button><a>` elements; WCAG AA contrast on dark surfaces; region names displayed properly. |
| **P1-05** | Build Admin Geography CRUD UI (Countries & Regions) and Employee Edit modal (`PATCH /users/:id`), plus expand Dashboard overview metrics (inquiries, hotels, places, rooms). | None | **M** | `apps/admin/src/features/{destinations,employees,dashboard}/*`, `apps/server/src/modules/dashboard/*` | Admins can create countries/regions and edit employee roles/departments from UI. |

### P2 — Core Travel Business
| Task ID | Description | Dependencies | Complexity | Files / Modules Affected | Acceptance Criteria |
|---|---|---|---|---|---|
| **P2-01** | Wire & verify Client `Hotels` and `Places` pages (`/hotels`, `/hotels/:slug`, `/places`, `/places/:slug`) with full responsiveness, SEO, and inquiry CTA. | P0-02, P1-01 | **M** | `apps/client/src/app/router.tsx`, `features/hotels/*`, `features/places/*` | Users can browse published hotels, rooms, and places end-to-end. |
| **P2-02** | Build Travel Packages module (Server model/CRUD + Admin management + Client listing/detail pages supporting Family, Honeymoon, Group & Signature types). | P1-01 | **L** | `packages/shared-types`, `packages/validation`, `apps/server/src/modules/packages/*`, `apps/admin`, `apps/client` | Admin creates/publishes packages; Client filters/views packages and submits inquiries/bookings. |
| **P2-03** | Build Transportation / Cab & Transfer inventory module (`TRANSPORTATION_*` permissions already defined). | None | **L** | `packages/*`, `apps/server/src/modules/transportation/*`, `apps/admin`, `apps/client` | Cab/transfer options manageable in Admin and selectable standalone or in trip planning. |
| **P2-04** | Build Bookings & Quotations lifecycle module (converting `converted` inquiries into trackable customer bookings with room/package inventory allocation). | P2-01, P2-02 | **L** | `packages/*`, `apps/server/src/modules/bookings/*`, `apps/admin`, `apps/client` | Customer booking history (`GET /bookings`) + Admin booking & quotation status workflow. |
| **P2-05** | Implement real About, Contact, Support & Policy pages in Client to eliminate dead `"Soon"` links. | None | **S** | `apps/client/src/features/*`, `Header.tsx`, `Footer.tsx` | All navigation and footer links resolve to functional pages. |

### P3 — Premium Experience
| Task ID | Description | Dependencies | Complexity | Files / Modules Affected | Acceptance Criteria |
|---|---|---|---|---|---|
| **P3-01** | Implement real Budget-Based Trip Recommendation engine (matching destination, hotels, rooms, packages, and cabs within user INR budget). | P2-01, P2-02, P2-03 | **L** | `apps/server/src/modules/trip-planning/*`, `apps/client/src/features/trip-planning/*` | Budget step dynamically surfaces feasible options and "No Dead End" alternatives. |
| **P3-02** | Build Experiences, Retreat & Meditation, Tour Guides, and Photography services modules (`EXPERIENCES_*`). | P2-02 | **L** | `packages/*`, `apps/server`, `apps/admin`, `apps/client` | Experiences & add-on services selectable in Packages and Custom Trip Builder. |
| **P3-03** | Unify Client & Admin luxury UI polish + Vite `manualChunks` optimization (`< 500 kB` bundles) + self-hosted/Cloudinary brand imagery. | P1-04 | **M** | `apps/client/vite.config.ts`, `apps/client/src/config/images.ts`, `apps/admin/index.html`, `RoomsManager.tsx` | Zero Vite chunk-size warnings; consistent `#0B2345`/`#D4AF37` & Playfair Display across apps. |

### P4 — Advanced Features
| Task ID | Description | Dependencies | Complexity | Files / Modules Affected | Acceptance Criteria |
|---|---|---|---|---|---|
| **P4-01** | Integrate transactional Email/SMTP service (unlocking `forgotPassword`, inquiry confirmation emails, and booking confirmations). | None | **M** | `apps/server/src/core/notifications/*`, `auth.service.ts`, `inquiry.service.ts` | Password reset emails and inquiry confirmations deliver reliably. |
| **P4-02** | Integrate Razorpay payment gateway + webhook signature verification + refund workflow (`PAYMENTS_*`, `REFUNDS_*`). | P2-04 | **L** | `apps/server/src/modules/payments/*`, `apps/client`, `apps/admin` | End-to-end payment checkout, idempotent webhook updates, and admin refund approval. |
| **P4-03** | Build AI Itinerary Assistant (LLM-backed itinerary drafting grounded on real Aurevia DB inventory). | P2-02, P3-01 | **L** | `apps/server/src/modules/ai/*`, `apps/client/src/features/trip-planning/*` | Generates realistic day-by-day itineraries linked to real hotels/places. |
| **P4-04** | Add Customer Reviews & Ratings (verified booking reviews with admin moderation) and WhatsApp concierge deep-link / Business API alerts. | P2-04, P4-01 | **M** | `apps/server/src/modules/reviews/*`, `apps/client`, `apps/admin` | Verified travelers submit moderated reviews; inquiries trigger concierge WhatsApp/email alerts. |

### P5 — Expansion
| Task ID | Description | Dependencies | Complexity | Files / Modules Affected | Acceptance Criteria |
|---|---|---|---|---|---|
| **P5-01** | Internationalization & multi-currency support (remove `z.literal('INR')` lock in `trip-planning.schema.ts`, seed multi-country inventory, currency conversion). | P2-02, P4-02 | **M** | `packages/validation/src/trip-planning.schema.ts`, `apps/server`, `apps/client` | Travelers can plan and price trips across international countries and currencies. |
| **P5-02** | Mobile-ready Auth & Push APIs (token-based refresh option alongside web cookies for native mobile clients + API pagination/rate-limit tuning). | P1-02 | **M** | `apps/server/src/modules/auth/*`, `apps/server/src/core/middleware/*` | Mobile clients can refresh tokens securely without browser `Origin`/cookie constraints. |
| **P5-03** | Analytics, Reporting & Audit Log module (`REPORTS_*`, `AUDIT_READ`) + Redis caching & CI/CD test/lint pipeline. | P2-04, P4-02 | **L** | `apps/server/src/modules/analytics/*`, `.github/workflows/*` | Automated CI runs `typecheck`, `lint`, `test`, `build`; admin reports export conversion/revenue metrics. |
