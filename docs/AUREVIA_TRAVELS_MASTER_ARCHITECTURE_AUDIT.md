# Aurevia Travels — Master Product & Architecture Audit Report (Phase 0)

**Date:** December 7, 2026 (`2026-12-07`)  
**Workspace Root:** `E:\Aurevia-Travels`  
**Phase Executed:** **Phase 0 ONLY (Read-Only Architecture & Database Audit)**  
**Source Code / Database Changes Made:** None (strictly read-only inspection; only this audit document was created).

---

## 1. Current Architecture & Monorepo Inventory

### 1.1 Workspace Topology (`package.json` + Workspaces)
Aurevia Travels is an **npm workspaces TypeScript monorepo** running Node `>=20.0.0` and npm `>=10.0.0` (verified in [package.json](file:///E:/Aurevia-Travels/package.json)):

| Workspace | Name | Stack & Port | Build / Test Tooling |
|---|---|---|---|
| `packages/shared-types` | `@aurevia/shared-types` | Pure TypeScript domain interfaces, API envelopes, status transitions, RBAC enums & permission matrix | `tsc` |
| `packages/validation` | `@aurevia/validation` | Zod `3.24.2` request/query schemas shared across client, admin, and server | `tsc`, Vitest (`35` tests / `1` file observed previously) |
| `apps/server` | `@aurevia/server` | Express `4.21.2`, Mongoose `8.10.1`, Helmet `8`, CORS, `express-rate-limit`, Pino, Multer `2.4`, Cloudinary `2.11`, JWT + bcryptjs (`:5000`) | `tsx` / `tsc`, Vitest (`262` tests / `23` files) |
| `apps/client` | `@aurevia/client` | React `19.0.0`, Vite `6.1.0`, React Router `7.2.0`, Redux Toolkit `2.5.1`, Axios `1.7.9`, Tailwind `3.4.17`, Framer Motion `12.4.7` (`:5173`) | `tsc -b && vite build`, Vitest (`56` tests / `8` files) |
| `apps/admin` | `@aurevia/admin` | React `19.0.0`, Vite `6.1.0`, React Router `7.2.0`, Redux Toolkit `2.5.1`, Axios `1.7.9`, Tailwind `3.4.17`, Lucide icons (`:5174`) | `tsc -b && vite build`, Vitest (`39` tests / `7` files) |

Root automation & quality gates configured in [package.json](file:///E:/Aurevia-Travels/package.json):
- `dev`, `dev:server`, `dev:client`, `dev:admin`, `dev:all`
- `build` (builds `shared-types` & `validation` first, then workspaces)
- `lint` (`eslint` across `packages`, `apps/server`, `apps/admin`, `apps/client`)
- `typecheck`, `test`, `format`, `format:check`, `seed`, `prepare` (`husky` + `lint-staged` + `commitlint`)

### 1.2 Backend Middleware & API Topology (`apps/server/src/app.ts`)
Express middleware chain in [app.ts](file:///E:/Aurevia-Travels/apps/server/src/app.ts):
1. Conditional `app.set('trust proxy', env.trustProxy)` via `parseTrustProxy` in [env.ts](file:///E:/Aurevia-Travels/apps/server/src/config/env.ts#L77-L97) (rejects permissive `"true"`).
2. `requestId` correlation ID middleware.
3. `helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } })`.
4. `cors({ origin: env.corsOrigins, credentials: true, ... })`.
5. Global `express-rate-limit` (`env.rateLimitWindowMs` = `900000`ms, `env.rateLimitMaxRequests` = `100`).
6. JSON & URL-encoded body parsing (`10mb` limit) + `cookieParser()`.
7. `pinoHttp` structured logging (skipping `/health`).
8. Static local uploads mounted at `/uploads`.
9. API mounts under `/api/v1` (`env.apiVersion`):
   - `/health` & `/api/v1/health`
   - `/api/v1/auth`
   - `/api/v1/destinations`
   - `/api/v1/places`
   - `/api/v1/hotels`
   - `/api/v1/rooms`
   - `/api/v1/dashboard`
   - `/api/v1/users`
   - `/api/v1/inquiries`
10. Global 404 handler + [errorHandler.ts](file:///E:/Aurevia-Travels/apps/server/src/core/middleware/errorHandler.ts) converting Mongoose `CastError` -> HTTP `400 VALIDATION_ERROR` and duplicate key `11000` -> HTTP `409 CONFLICT`.

### 1.3 Deployment & Environment Baseline
- Staging blueprint defined in [render.yaml](file:///E:/Aurevia-Travels/render.yaml): `aurevia-api-staging` (Node web service, healthCheck `/health`), `aurevia-client-staging` (static site + SPA rewrite), `aurevia-admin-staging` (static site + SPA rewrite).
- Cookie & proxy env validation in [env.ts](file:///E:/Aurevia-Travels/apps/server/src/config/env.ts) enforces HTTPS `SameSite=none; Secure=true` compatibility, blocks public suffix shared `REFRESH_COOKIE_DOMAIN` values (`onrender.com`, `vercel.app`, etc.), and configures `REFRESH_GRACE_PERIOD_MS`.
- `.env.example` reserves future blocks for `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` and `SMTP_*` ([.env.example](file:///E:/Aurevia-Travels/.env.example#L73-L82)), neither of which has runtime integration yet.

---

## 2. Existing Feature Mapping & Inventory

### 2.1 Backend Modules Implemented
1. **Auth (`apps/server/src/modules/auth`):**
   - Registration (`POST /register`), Customer login (`POST /login`), Staff-only login (`POST /admin/login` checking `INTERNAL_ROLES`), token refresh (`POST /refresh` with `validateOrigin`), logout (`POST /logout` with `validateOrigin`), session check (`GET /me`, `GET /admin/me` with `requireInternalRole`), `forgot-password`, and `reset-password` ([auth.routes.ts](file:///E:/Aurevia-Travels/apps/server/src/modules/auth/auth.routes.ts), [auth.service.ts](file:///E:/Aurevia-Travels/apps/server/src/modules/auth/auth.service.ts)).
   - Refresh tokens are stored **only as SHA-256 hashes** (`refreshTokenHash`, `previousRefreshTokenHash`) using atomic `findOneAndUpdate` rotation + configurable grace window (`env.refreshGracePeriodMs`) + replay detection revocation.
   - `forgotPassword` persists hashed `resetToken` + 1-hour expiry, with `// TODO: Send email with resetToken` at [auth.service.ts](file:///E:/Aurevia-Travels/apps/server/src/modules/auth/auth.service.ts#L460) (no SMTP sender yet).
2. **Destinations & Geography (`apps/server/src/modules/destinations`):**
   - Models: `Country`, `Region`, `Destination` (`draft | published | archived` lifecycle, `media[]` subdocuments).
   - Public endpoints: `/countries`, `/regions`, `/` (`status: 'published'` enforced), `/:slug`.
   - Admin endpoints: `/admin`, `/admin/:id`, create/update/archive, countries/regions creation, and full media management (single/multi upload, signed Cloudinary params, add URL, reorder, update alt/isPrimary, delete).
3. **Places (`apps/server/src/modules/places`):**
   - Model `Place` linked to `destinationId`; public listing/slug routes + admin CRUD + media upload/reorder/update/delete.
4. **Hotels & Rooms (`apps/server/src/modules/hotels`):**
   - Models `Hotel` (linked to `destinationId`, optional `placeId`) and `Room` (linked to `hotelId`).
   - Public routes enforce parent-hotel `published` visibility before returning rooms (`queryRooms`, `getRoomById`).
   - Admin CRUD for hotels and rooms + hotel media endpoints.
5. **Inquiries / Leads (`apps/server/src/modules/inquiries`):**
   - Public rate-limited lead submission (`POST /api/v1/inquiries`, 10 req / 15 min / IP).
   - Staff endpoints (`GET /`, `GET /:id`, `PATCH /:id/status`) with state-machine transition validation (`INQUIRY_STATUS_TRANSITIONS`: `new -> contacted -> qualified -> converted -> closed`), optimistic concurrency (`expectedStatus`), and immutable `statusHistory[]` audit trail.
6. **Users / Employees (`apps/server/src/modules/users`):**
   - Staff management (`/api/v1/users`) excluding customers by default (`role: { $ne: 'customer' }`), enforcing hierarchy via [requireHierarchy.ts](file:///E:/Aurevia-Travels/apps/server/src/core/middleware/requireHierarchy.ts) and preventing self-role/self-status mutation.
7. **Dashboard (`apps/server/src/modules/dashboard`):**
   - Aggregates `Destination` status counts and 5 most recently updated destinations (`GET /api/v1/dashboard/overview`).
8. **Media Engine (`apps/server/src/core/media` + `middleware/upload.ts`):**
   - Strategy abstraction (`MediaStorageProvider`) with `LocalStorageProvider` (`uploads/`) and `CloudinaryProvider` (auto-selected when credentials configured), magic-byte signature validation (`checkFileSignature`), per-file image (`15MB`)/video (`100MB`) limits, and `120MB` batch memory protection.

### 2.2 Client Website (`apps/client`) Existing Capabilities
- **Mounted Routes ([router.tsx](file:///E:/Aurevia-Travels/apps/client/src/app/router.tsx)):**
  - `/` -> `HomePage` (streamlined 7-section luxury homepage: `HeroSection` with Concierge Trip Bar, `ValueStrip`, `FeaturedDestinations`, `SignatureExperiences`, `BuildYourJourney`, `HowItWorks`, `FinalCTA`).
  - `/destinations` -> `DestinationsPage` (live search, region filter, pagination).
  - `/destinations/:slug` -> `DestinationDetailPage` (editorial detail, gallery filter + lightbox, metadata, `PlanMyTripModal` inquiry submission).
  - `/build-my-trip` -> `BuildMyTripPage` (6-step planner: `DestinationStep`, `DatesStep`, `TravelersStep`, `BudgetStep`, `TravelStyleStep`, `TripReview` submitting to `POST /api/v1/inquiries`).
  - `/auth/login` & `/auth/register` -> `AuthLayout`.
- **Unmounted / Orphaned Features Existing on Disk in `apps/client`:**
  - `apps/client/src/features/hotels/` (`HotelsPage`, `HotelDetailPage`, `RoomsList`, `hotelSlice`, `hotel.api.ts`) & `apps/client/src/features/places/` (`PlacesPage`, `PlaceDetailPage`, `placeSlice`, `place.api.ts`) are wired into `store/index.ts`, **not mounted in `router.tsx`**, still use legacy light-mode indigo styling (`bg-white`, `text-gray-900`, `mailto:hello@aureviatravels.com`), and currently correspond to `0` DB records.
  - Unused legacy homepage sections (`BudgetSection.tsx`, `ConciergeSection.tsx`, `LeadConversion.tsx`, `NoDeadEndSection.tsx`, `ServicesSection.tsx`, `SignatureJourneys.tsx`, `SignaturePackages.tsx`, `TravelInspiration.tsx`, `WhyAurevia.tsx`) remain on disk in `features/home/components/`.
- **Design Tokens ([tailwind.config.ts](file:///E:/Aurevia-Travels/apps/client/tailwind.config.ts)):** Midnight navy `#0B2345`, surface `#0A1628`/`#0E1D33`, champagne gold `#D4AF37`, warm ivory `#FAF8F5`, `Playfair Display` + `Inter`.

### 2.3 Admin Portal (`apps/admin`) Existing Capabilities
- Protected by `ProtectedRoute` checking `INTERNAL_ROLES` and bootstrapped via silent `/auth/refresh` + `/auth/admin/me` in [router.tsx](file:///E:/Aurevia-Travels/apps/admin/src/app/router.tsx).
- Implemented sidebar groups in [AdminShell.tsx](file:///E:/Aurevia-Travels/apps/admin/src/layouts/AdminShell.tsx#L19-L47):
  - **Overview:** `DashboardPage` (`/dashboard`)
  - **Customer Inquiries:** `InquiryListPage` (`/inquiries`) with filter + status transition modal
  - **Travel Inventory:** `DestinationListPage`/`FormPage`, `PlaceListPage`/`FormPage`, `HotelListPage`/`FormPage` + `RoomsManager`/`RoomFormModal` + shared `MediaManager` UI
  - **Management:** `EmployeesPage`, `CreateEmployeeModal`, `RolesPage` permission matrix

---

## 3. Existing Database & Domain Mapping (Live Verified Inspection)

Read-only inspection of `aurevia_dev` (zero records altered):

| Collection | Count | Status / Role Breakdown | Existing Indexes | Notes |
|---|---:|---|---|---|
| `countries` | `1` | Active `IN` (India) | `_id_`, `code_1` (unique), `slug_1` (unique), `isActive_1` | Geographic root |
| `regions` | `2` | Active regions referencing `Country` | `_id_`, `slug_1` (unique), `country_1_isActive_1` | Geographic tier 2 |
| `destinations` | `11` | `published`: `7`, `draft`: `4` | `_id_`, `slug_1` (unique), `status_1_isFeatured_1_sortOrder_1`, `region_1_status_1`, text(`name,description,tags`) | Core live catalog; deprecated `coverImage`/`images` co-exist with `media[]` |
| `places` | `0` | — | `_id_`, `slug_1` (unique), `destinationId_1_status_1`, text(`name,description`) | Schema & admin CRUD ready; empty in DB |
| `hotels` | `0` | — | `_id_`, `slug_1` (unique), `destinationId_1_status_1`, `placeId_1_status_1`, text(`name`) | Schema & admin CRUD ready; lacks pricing/accommodation-type enum/supplier link |
| `rooms` | `0` | — | `_id_`, `hotelId_1_status_1` | Schema & admin CRUD ready; lacks rates, inventory allotment, blackout dates |
| `users` | `10` | `8` active internal staff (`super_admin`, `admin`, `manager`, `sales_executive`, `operations_executive`, `content_manager`, `finance_manager`, `support_executive`) + `2` active `customer` | `_id_`, `email_1` (unique), `role_1` | Hashed refresh token rotation fields present |
| `inquiries` | `32` | `new`: `30`, `contacted`: `1`, `qualified`: `1` | `_id_`, `destination_1_status_1`, `email_1_createdAt_-1` | Stores public trip leads & `statusHistory[]`; not yet linked to `userId` or `TravelRequest` |

### Domain Mapping vs Target Blueprint
- **Existing (`8` models):** `User`, `Country`, `Region`, `Destination`, `Place`, `Hotel`, `Room`, `Inquiry`.
- **Target Conceptual Domains Missing from Schema:** `CustomerProfile` / `TravelPreference`, `Package`, `Category`, `Tag`, `Itinerary`, `ItineraryDay`, `TripStop`, `AccommodationType` / property subtypes (`hotel.propertyType` + `RoomRate`), `Experience` / `Activity`, `Vehicle` / `TransportService`, `GuideProfile`, `PhotographerProfile`, `Supplier`, `SupplierService`, `TravelRequest`, `AIRecommendation`, `Proposal`, `ProposalVersion`, `Booking`, `BookingItem`, `Payment`, `Refund`, `Assignment`, `Wishlist`, `Review`, `SupportTicket`, `Notification`, `JourneyMilestone`, `TravelAlert`, `Coupon` / `Offer`, `AuditLog`, `CmsConfig`.

---

## 4. Reusable Code, Components, Patterns & APIs

1. **Auth & Token Mechanics:**
   - Server SHA-256 refresh rotation + grace window (`auth.service.ts`), `validateOrigin` anti-CSRF (`validateOrigin.ts`), `authenticate`, `requireInternalRole`, `authorize`, `checkHierarchy` (`users`).
   - Admin single-flight refresh pattern in [admin api-client.ts](file:///E:/Aurevia-Travels/apps/admin/src/lib/api-client.ts) and Client subscriber queue in [client api-client.ts](file:///E:/Aurevia-Travels/apps/client/src/lib/api-client.ts).
2. **Validation & API Response Contract:**
   - Standardized `{ success, data, error: { code, message, details, requestId }, pagination }` contract in `@aurevia/shared-types` and `shared/utils/response.ts`.
   - Shared Zod validation middleware `validate(schema, 'body' | 'query')`.
3. **Media Infrastructure:**
   - Reusable `mediaSubdocumentSchema`, `MediaStorageProvider` (`local` + `cloudinary` signed upload), magic-byte Multer validator (`upload.ts`), Admin `MediaManager` component, and frontend `resolveMediaUrl` helper.
4. **Admin & Client Feature Patterns:**
   - Modular `model -> service -> controller -> routes` backend modules.
   - Client `ui/*` primitives (`Button` with `asChild`, `Container`, `Card`, `Badge`, `SectionHeading`, `EmptyState`, `ErrorState`, `LoadingState`), `FadeIn`/`SlideUp`, and 6-step trip planning Redux wizard (`tripPlanningSlice.ts`).
   - Admin CRUD + modal workflows (`HotelFormPage` + `RoomsManager` + `InquiryListPage` status drawer/history pattern).

---

## 5. Missing Feature Mapping

| Area | Missing Capabilities Compared to Target Blueprint |
|---|---|
| **Client Website Navigation & Homepage** | Mega-menus (Destinations, Packages), Stay/Transport/Services nav routes, Global Search, Wishlist shortcut, Account/Dashboard dropdown, Password Recovery routes (`/auth/forgot-password`, `/auth/reset-password`), Travel Finder (`category`/duration/traveler filters), Travel by Category showcase, Package Discovery, Transport/Service Marketplace sections. *(Note: Customer stories / reviews section must wait until verified real reviews exist—never fabricate.)* |
| **Client Session Persistence** | Client SPA lacks startup silent refresh (`initAuth`) matching Admin Portal, so page reloads lose in-memory customer auth state even when valid `refreshToken` cookie exists. |
| **Package Catalogue Engine** | `Package`, `Category`, `Tag` models, multi-category tagging (16 primary + 15 discovery categories), day-wise itinerary view, inclusions/exclusions, tax/pricing rules, availability status, filters, SEO slug routes (`/packages`, `/packages/:slug`). |
| **Travel Services Marketplace** | Property subtypes on stays (resort, homestay, villa, glamping, heritage, etc.) + `Room` seasonal rates/rules; `Vehicle`/`TransportService`; `Experience`/`Activity`; `GuideProfile`/`PhotographerProfile`; non-instant assistance enquiry flows (visa, insurance, flights, dining). |
| **AI Concierge & Build Your Own Package** | Saveable `TravelRequest` entity linked to user/guest session; AI orchestration service bounded strictly to real published catalogue inventory (never fabricating suppliers/prices); `AIRecommendation` & versioned `Proposal` / `ProposalVersion` (`Essential / Signature / Extraordinary` tiers); human consultant escalation & approval gate. |
| **Customer Account & Dashboard** | Customer profile management (`CustomerProfile`), Travel DNA (`TravelPreference`), Wishlist persistence, Saved Itineraries, My Trips, My Bookings, Payments/Receipts, Custom Proposals review/revision, Support tickets, Notification center, Journey Companion (`/trips/:id/companion`). |
| **Direct Booking & Payments** | Availability verification + hold logic, server-side pricing/tax calculation, idempotent `Booking` & `BookingItem` creation, Razorpay payment gateway + cryptographic webhook verification (`Payment`, `Refund`), explicit split state machines (`paymentStatus` ≠ `bookingStatus` ≠ `supplierConfirmationStatus`). |
| **Admin Portal Modules** | Customer directory (`Customers` UI), Package/Category/Tag/Itinerary managers, Transport/Activities/Guides/Photographers CRUD, AI Concierge & Proposal builder/approver UI, Bookings/Payments/Refunds operations, Review moderation, Support tickets, Offers/Coupons, CMS/SEO, Reports/Audit logs, Platform Settings. |
| **Partner / Supplier Domain (Future Phase 6)** | `Supplier` & `SupplierService` models, onboarding/KYC verification, Admin approval, partner rate/availability calendars, booking confirmation/rejection webhooks/APIs, payout ledger. |
| **Platform Operations & Email** | Transactional SMTP/email provider (needed for password recovery, booking receipts, proposal notifications), centralized `AuditLog`, dynamic sitemap generator & JSON-LD structured data. |

---

## 6. Database & API Impact Assessment

### 6.1 Database Impact Assessment
- **Preservation Strategy:** All 8 existing collections (`countries`, `regions`, `destinations`, `places`, `hotels`, `rooms`, `users`, `inquiries`) must retain their exact existing document shapes, ObjectId references, and indexes. Zero destructive migrations or field drops.
- **Additive Extensions to Existing Collections:**
  - `users`: optional `customerProfileRef` or additive customer metadata (`preferredCurrency`, `emailVerifiedAt`), defaulting safely without breaking existing `10` users.
  - `hotels`: additive `propertyType` (`hotel | resort | homestay | villa | camp | cottage | heritage | eco_stay | hostel | treehouse`), `bookingMode` (`direct | inquiry_only`), `isVerified` / `supplierId` (optional) — existing `category`, `amenities`, `media`, `status` stay untouched.
  - `rooms`: additive `basePricePerNight`, `currency`, `maxUnits`, `taxRatePercent`, `cancellationPolicy`, `bookingMode` — existing `hotelId`, `occupancy`, `media`, `status` untouched.
  - `inquiries`: additive optional `userId`, `sourceModule` (`destination | package | hotel | service | concierge`), `assignedTo`, `travelRequestId` — preserves all `32` live inquiries cleanly.
- **New Collections (Phased Creation):** `categories`, `tags`, `packages`, `itineraries`, `experiences`, `transportServices`, `serviceProviders` (`guides/photographers`), `suppliers`, `supplierServices`, `travelRequests`, `aiRecommendations`, `proposals`, `bookings`, `payments`, `refunds`, `wishlists`, `reviews`, `supportTickets`, `notifications`, `auditLogs`.

### 6.2 API Impact Assessment
- **Existing Route Compatibility:** Every `/api/v1/auth/*`, `/destinations/*`, `/places/*`, `/hotels/*`, `/rooms/*`, `/inquiries/*`, `/users/*`, `/dashboard/*` contract remains 100% intact for existing consumers.
- **New Versioned Route Mounts (`/api/v1/...`):**
  - Phase 1: `/categories`, `/packages` (public `status: 'published'` + `/admin` routes).
  - Phase 2: `/experiences`, `/transport`, `/travel-services` (plus public `/hotels` & `/places` filter enhancements).
  - Phase 3: `/account`, `/wishlist`, `/bookings`, `/payments` (including signed `/payments/webhook`), `/customers` (admin CRM).
  - Phase 4: `/travel-requests`, `/concierge`, `/proposals`, `/itineraries`.
  - Phase 5: `/companion`, `/support`, `/notifications`, `/reviews`, `/audit-logs`, `/cms`.
  - Phase 6: `/suppliers`, `/partner/*`.

---

## 7. Security, Authorization & RBAC Assessment

### 7.1 Current Security Posture & Findings
1. **Verified Strong Controls:**
   - HttpOnly refresh cookies + SHA-256 hash rotation + replay revocation; access tokens kept purely in Redux / module memory (`localStorage` is NOT used).
   - Strict `validateOrigin` (`Origin` allowlist + `X-Requested-With: XMLHttpRequest`) on `/refresh` and `/logout`.
   - Separate `/auth/admin/login` and `/auth/admin/me` enforced via `requireInternalRole`.
   - `queryDestinations`, `queryHotels`, `queryPlaces`, and `queryRooms` enforce `status: 'published'` (plus published parent hotel check for rooms).
2. **RBAC Role Count Discrepancy Observed (Must Preserve & Document):**
   - Live DB (`users` collection) and [seed.ts](file:///E:/Aurevia-Travels/apps/server/scripts/seed.ts) actively instantiate **8 internal staff roles**: `super_admin`, `admin`, `manager`, `sales_executive`, `operations_executive`, `content_manager`, `finance_manager`, `support_executive`.
   - `@aurevia/shared-types` [roles.ts](file:///E:/Aurevia-Travels/packages/shared-types/src/enums/roles.ts#L7-L59) already defines **12 internal staff roles** (`INTERNAL_ROLES`, adding `travel_consultant`, `partner_manager`, `analyst`, `viewer`) + `customer`, plus dormant `Permission` constants (`PACKAGES_*`, `TRANSPORTATION_*`, `EXPERIENCES_*`, `GUIDES_*`, `PHOTOGRAPHERS_*`, `BOOKINGS_*`, `PAYMENTS_*`, `REFUNDS_*`, `TRIP_REQUESTS_*`, `QUOTATIONS_*`, `AUDIT_READ`, `REPORTS_*`, `SETTINGS_*`).
   - **Action:** Reuse all existing roles & permission keys (`12` internal roles, including the `8` primary active roles) rather than replacing them; only add additive permissions cleanly (e.g., `PROPOSALS_*`, `SUPPLIERS_*`, `REVIEWS_*`, `SUPPORT_*`, `CMS_*`) mapped deterministically to these roles.
3. **Security Hardening Gaps Discovered in Audit:**
   - **Missing `requireInternalRole` Middleware on Three Admin Route Files:** [inquiry.routes.ts](file:///E:/Aurevia-Travels/apps/server/src/modules/inquiries/inquiry.routes.ts), [user.routes.ts](file:///E:/Aurevia-Travels/apps/server/src/modules/users/user.routes.ts), and [dashboard.routes.ts](file:///E:/Aurevia-Travels/apps/server/src/modules/dashboard/dashboard.routes.ts) use `authenticate` + `authorize(...)` without explicit `requireInternalRole`. Currently safe because `UserRole.CUSTOMER` lacks those permissions, but adding `requireInternalRole` brings defense-in-depth parity with `destinations`/`hotels`/`places`/`rooms`.
   - **Room Mutation Permission Alignment:** [hotel.routes.ts](file:///E:/Aurevia-Travels/apps/server/src/modules/hotels/hotel.routes.ts#L21) & [room.routes.ts](file:///E:/Aurevia-Travels/apps/server/src/modules/hotels/room.routes.ts#L14-L15) require `ACCOMMODATIONS_*` on room writes despite defining dedicated `ROOMS_CREATE`/`UPDATE`/`ARCHIVE` permissions in `RolePermissions`.
   - **Per-Endpoint Rate Limiting Gaps:** `POST /auth/login`, `POST /auth/admin/login`, `POST /auth/forgot-password`, `POST /auth/reset-password`, and `POST /auth/register` rely solely on the global limiter (`100` req / 15m) without dedicated strict brute-force rate limiters (unlike `inquiries`).
   - **Payment, AI & Partner Trust Boundaries (Future Phases):**
     - **Direct Booking Integrity:** Client-submitted prices must NEVER be trusted; totals, taxes, and availability must be computed/locked server-side atomically with idempotency keys.
     - **Payment != Confirmation:** Razorpay/gateway signature verification & webhook deduplication confirm payment capture only; booking remains `pending_supplier_confirmation` until supplier/operations verification succeeds.
     - **AI Guardrails:** Prompt + RAG tool boundary must read only `published` catalogue IDs; validate every recommended entity ID against DB before displaying; enforce human consultant sign-off above configurable budget/complexity thresholds.
     - **Ownership & Tenant Isolation:** Customer routes (`/bookings`, `/wishlist`, `/travel-requests`, `/proposals`, `/companion`, `/support`) must strictly filter by `{ userId: req.user.id }`. Future Partner Portal endpoints must scope queries strictly to `supplierId`.

---

## 8. Technical Risks & Dependencies

| Risk / Dependency | Impact | Mitigation |
|---|---|---|
| **Near-Empty Catalogue Data (`0` Hotels/Rooms/Places, `6/7` Destinations lack photos)** | Rich discovery/marketplace UIs look barren or fall back to placeholder stock images. | Keep secondary catalogue sections grounded (empty states + Admin upload guides) until real records/media are authored in Admin. |
| **Duplicate/Orphaned Light-Mode Client Code (`hotels/` & `places/`)** | Unmounted light-mode React pages with `mailto:` CTAs clash visually with Aurevia's dark navy/gold luxury UX. | Refactor `hotels/` & `places/` onto Aurevia's dark editorial tokens + `PlanMyTripModal` / booking CTA before mounting routes in Phase 2. |
| **No Transactional Email / SMTP Provider Configured** | Password recovery (`forgotPassword`), booking confirmations, and proposal notifications cannot reach users automatically. | Implement a clean `EmailProvider` abstraction (`logger`/console fallback in dev, Resend/SMTP in staging/prod) in Phase 3 prerequisites. |
| **Vite Main Client Bundle Size (`503.98 kB` Observed Earlier)** | Growing marketplace/concierge routes will bloat initial JS payload if vendor chunks remain unsplit. | Add Vite `manualChunks` (`vendor-react`, `vendor-redux`, `vendor-motion`) in Phase 1 while keeping route-level `lazy()`. |
| **AI Latency, Hallucination & Cost Controls** | Direct LLM calls inside synchronous web requests risk timeouts or invented hotels/prices. | Store async `TravelRequest` + structured JSON schema output validated strictly against published MongoDB IDs, plus deterministic rule-based fallback. |
| **Concurrency on Inventory & Payments** | Double-booking limited rooms/packages or duplicate webhook processing. | Enforce idempotency keys, conditional atomic MongoDB updates (transactions/replica-set check), and webhook event ID deduplication indexes. |

---

## 9. Backward-Compatible Migration Proposals

Every schema evolution follows an **expand-only, zero-downtime** pattern (with `mongodump` / JSON snapshot backup stored under `apps/server/backups/` before any approved production/staging change):
1. **Expand First:** Add new fields (`userId`, `propertyType`, `bookingMode`, etc.) as **optional with safe schema defaults**; never rename or drop live columns (`coverImage`, `images`, `destinationName`, etc.) while clients consume them.
2. **Idempotent Backfill Scripts:** Follow the existing pattern in [apps/server/scripts/](file:///E:/Aurevia-Travels/apps/server/scripts) (dry-run flag + idempotent check, e.g., linking existing `inquiries` to `users` by verified matching email only when unambiguous, and copying legacy `coverImage` into `media[]` if `media` is empty).
3. **Zero-Downtime Indexing:** Create indexes programmatically or via idempotent migration runner before traffic spikes on `packages`, `travelRequests`, `bookings`, `payments` (unique idempotency + webhook event ID indexes).

---

## 10. Phased Implementation Roadmap

1. **Phase 1 — Premium Navigation, Discovery & Package Catalogue**
   - `Category`, `Tag`, `Package` & `Itinerary` backend schemas, admin CRUD/RBAC (`PACKAGES_*`, `CONTENT_MANAGER`/`ADMIN`), and public `status: 'published'` endpoints.
   - Extend client homepage & responsive navbar cleanly (Destinations & Packages mega menus, working search/category discovery, `manualChunks` optimization) + `/packages` & `/packages/:slug`.
   - Zero fake testimonials/ratings; show verified content only.
2. **Phase 2 — Travel Services Marketplace & Inquiry Workflows**
   - Extend `Hotel` subtypes (`propertyType`), `Experience`/`Activity`, `Vehicle`/`TransportService`, `GuideProfile`/`PhotographerProfile`, and service-assistance inquiries.
   - Refactor and mount Client `/stays` (`hotels`), `/places`, `/experiences`, `/transport`, `/services` in unified navy/gold/ivory design language; wire `inquiry` context tagging; align `ROOMS_*` permissions & `requireInternalRole` defense-in-depth on existing admin routes.
3. **Phase 3 — Customer Auth Continuity, Account Dashboard & Direct Booking**
   - Client `initAuth` silent cookie refresh + Forgot/Reset Password client pages + transactional `EmailProvider`.
   - Customer Account Hub (`/account`: profile, wishlist, saved itineraries, bookings, receipts, notifications).
   - Server-authoritative `Booking` + Razorpay `Payment` / webhook + `Refund` workflows (`paymentStatus` isolated from supplier confirmation), plus Admin Booking/Payment/Refund/Customer modules.
4. **Phase 4 — AI Concierge & Custom Proposal Workflow**
   - Saveable `TravelRequest`, `CustomerPreference` (Travel DNA), `AIRecommendation`, and versioned `Proposal` (`Essential / Signature / Extraordinary`).
   - Upgrade `/build-my-trip` into saveable AI-assisted concierge grounded strictly in published catalog records with risk/assumption disclosure + human consultant escalation queue in Admin.
5. **Phase 5 — Journey Companion, Verified Reviews, Support & Operations**
   - `/trips/:id/companion` (confirmed itinerary, vouchers, pickup/route details, milestone tracking, alerts), `SupportTicket`, verified-booking-only `Review` + Admin moderation, `Offers/Coupons`, CMS/SEO tools (`sitemap.xml`, JSON-LD), and central `AuditLog`.
6. **Phase 6 — Partner Portal & Supplier Inventory Integrations**
   - `Supplier` & `SupplierService` onboarding, KYC/admin approval, supplier rate/availability calendars, confirmation/rejection workflow, and payout ledger (`partner_manager` role integration).
7. **Phase 7 — Personalization, Loyalty & International Expansion**
   - Multi-currency display (`INR` + international), regional advisories, personalized recommendations, loyalty/tier perks.

---

## 11. Testing & Release Acceptance Criteria

Every phase (1–7) must satisfy **all** release gates before advancing:
1. **Static & Build Gates:** `npm run lint` (`0` errors), `npm run typecheck` (`5/5` workspaces), `npm run build` (`5/5` workspaces).
2. **Automated Regression Suite (`npm test`):** All existing (`392+`) tests pass plus new unit/integration tests covering every new model, Zod schema, service edge case, UI flow, loading/empty/error state, and RBAC matrix check.
3. **Security & Isolation Checks:**
   - Unauthenticated access to private customer/admin endpoints returns `401`.
   - Customer token hitting admin endpoints or internal staff lacking required permission returns `403`.
   - Customer A reading/mutating Customer B's wishlist, travel request, proposal, booking, or ticket returns `403`/`404`.
   - Public endpoints return **only** `status: 'published'` records (and `Room` endpoints verify published parent `Hotel`).
   - Invalid ObjectIds return `400 VALIDATION_ERROR`.
4. **Booking & AI Integrity Checks (Phases 3–4):** Tampered client totals are rejected/ignored; duplicate payment webhooks/idempotency keys produce zero double charges; AI outputs never cite non-existent or draft/archived catalog IDs.
5. **UI, Responsiveness & Database Safety Checks:** Real-browser visual QA across desktop/tablet/mobile (`320px`, `390px`, `768px`, `1280px+`), keyboard/reduced-motion verification, and read-only DB count verification confirming zero unintended data loss.
