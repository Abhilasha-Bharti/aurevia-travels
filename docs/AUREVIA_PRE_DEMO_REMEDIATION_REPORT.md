# Aurevia Travels — Pre-Demo Remediation Report

**Date:** December 6, 2026 (`2026-12-06T13:33+05:30`)  
**Project Root:** `E:\Aurevia-Travels`  
**Scope:** Targeted pre-demo remediation pass (code fixes, configuration updates, unit/integration tests, and technical verification). No public deployment was performed, and MongoDB data/users (`aurevia_dev`) remain unmodified.

**Staging Demo Readiness Verdict:** **READY FOR STAGING DEMO (WITH MANUAL ENV/CONTENT & BROWSER QA PREREQUISITES)**

---

## 1. Issues Fixed

### Phase 1 — Production Authentication, Cookie & Proxy Configuration
- **Strict Proxy Hop Trust (`apps/server/src/config/env.ts`, `apps/server/src/app.ts`, `.env.example`):** Added `parseTrustProxy(raw, nodeEnv)` rejecting blind boolean `"true"`, negative numbers, and invalid strings; defaults to `1` hop in `production` (Render edge proxy) and `0` in `development`/`test`. Configured `app.set('trust proxy', env.trustProxy)` when `env.trustProxy > 0` so `express-rate-limit` tracks real client IPs behind a single reverse proxy without allowing arbitrary `X-Forwarded-For` spoofing.
- **Render Staging Cross-Origin Cookie Alignment (`render.yaml`):** Added `TRUST_PROXY="1"`, `REFRESH_COOKIE_SAMESITE="none"`, and `REFRESH_COOKIE_SECURE="true"` to `aurevia-api-staging`, leaving `REFRESH_COOKIE_DOMAIN` unset (host-only, PSL-compliant) with documented custom-domain `lax` + `REFRESH_COOKIE_DOMAIN` option.
- **Admin Refresh Interceptor Path (`apps/admin/src/lib/api-client.ts`):** Updated `isRefreshRequest` to exclude `/auth/admin/login` alongside `/auth/refresh` and `/auth/login` so admin login requests do not attach stale Bearer tokens or trigger refresh loops on `401`.

### Phase 2 — Production Media Configuration & URL Resolution
- **Why Cloudinary Is Required in Production:** `validateEnv()` (`apps/server/src/config/env.ts:203-218`) requires `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` when `NODE_ENV=production` (unless `MEDIA_STORAGE_PROVIDER=local`) because static/container hosts such as Render use ephemeral local disks.
- **Safe Cross-Origin `/uploads/...` Resolution (`apps/client/src/lib/media-utils.ts`, `apps/admin/src/lib/media-utils.ts`):** Added `resolveApiOrigin()` and `resolveMediaUrl()` helpers that:
  - Pass `https://` (Cloudinary/CDNs), `http://`, `data:`, and `blob:` URLs through unchanged.
  - Keep `/uploads/...` paths relative when `VITE_API_BASE_URL` is `/api/v1` or unset (preserving Vite dev proxy behavior).
  - Prefix `/uploads/...` paths with the backend HTTP(S) origin when `VITE_API_BASE_URL` points to an external API host (e.g. `https://aurevia-api-staging.onrender.com/api/v1`).
- **Updated All Client & Admin Media Consumers:**
  - Client: `getDestinationCoverImage`, `getDestinationGallery` (serving `HomePage`, `FeaturedDestinations`, `DestinationsPage`, `DestinationDetailPage`, `DestinationStep`), `HotelsPage`, `HotelDetailPage` (also fixed `cover` string vs `.url` bug), `PlacesPage`, and `PlaceDetailPage`.
  - Admin: `DestinationListPage`, `DestinationFormPage`, and `MediaManager` components in `destinations`, `hotels`, and `places`.

### Phase 3 — Public Room Visibility Security
- **Parent Hotel Status Check (`apps/server/src/modules/hotels/hotel.service.ts`):**
  - `listRooms()` (`publicOnly: true`) now verifies `Hotel.findOne({ _id: hotelId, status: 'published' })` and throws `NotFoundError('Hotel')` before querying `Room`, preventing draft/archived parent hotels from exposing published rooms.
  - `getRoomById()` now verifies both `Room.status === 'published'` and parent `Hotel.status === 'published'`, throwing `NotFoundError('Room')` otherwise.
  - `listRoomsAdmin()` and `getRoomByIdAdmin()` retain full draft/published/archived visibility for authorized internal roles.
  - Added regression unit tests in `apps/server/src/modules/hotels/__tests__/room.service.test.ts`.

### Phase 4 — API Path Corrections
- Replaced broken `/hotels/countries|regions` and `/places/countries|regions` paths with canonical `/destinations/countries` and `/destinations/regions` across:
  - `apps/client/src/features/hotels/api/hotel.api.ts`
  - `apps/client/src/features/places/api/place.api.ts`
  - `apps/admin/src/features/hotels/api/hotel.api.ts`
  - `apps/admin/src/features/places/api/place.api.ts`
- Added regression tests in `apps/client/src/features/hotels/__tests__/hotel.api.test.ts` and `apps/admin/src/features/hotels/__tests__/hotel.api.test.ts`.

### Phase 5 — Build My Trip UI Contrast
- Replaced unreadable dark-navy `text-primary`/`bg-primary`/`border-primary` tokens on `#051124` backgrounds with crisp champagne-gold `text-accent`/`bg-accent`/`border-accent` tokens in:
  - `apps/client/src/features/trip-planning/components/steps/TravelStyleStep.tsx` (also added `aria-pressed` and focus ring)
  - `apps/client/src/features/trip-planning/components/steps/TripReview.tsx` (confirmation icon & circle)
  - `apps/client/src/features/trip-planning/components/TripProgress.tsx` (mobile step indicator, progress bar fill, active/completed step circles & labels)

### Phase 6 — `zod` Production Dependency Analysis
- **Installed Version:** `zod@3.25.76` (latest 3.x minor; `"zod": "^3.24.2"` in `apps/server/package.json` and `packages/validation/package.json`).
- **Advisory:** `GHSA-mrhx-c7xc-m3w5` (High: memory exhaustion when validating oversized constrained collections on `zod <4.6.6`).
- **Compatibility Finding:** **No patched `zod@3.x` version exists on npm.** `npm audit` requires a breaking major upgrade (`zod@4.6.7`), which changes `ZodError` (`error.errors` -> `error.issues` in `apps/server/src/core/middleware/validate.ts:28` and `TripReview.tsx:66`) and schema builder/error-map APIs across `@aurevia/validation`.
- **Action Taken:** Per policy (`no --force`, `no blind major upgrades`), `zod` was kept at `3.25.76`. Risk in staging/demo is mitigated by Express's `10mb` JSON body limit, global/route rate limiting, and tight `.max(...)` bounds on Zod arrays/strings. Dedicated Zod v4 migration remains tracked for explicit approval.

---

## 2. Files Changed / Created in This Pass

**Created:**
- [apps/admin/src/lib/media-utils.ts](file:///E:/Aurevia-Travels/apps/admin/src/lib/media-utils.ts)
- [apps/admin/src/lib/__tests__/media-utils.test.ts](file:///E:/Aurevia-Travels/apps/admin/src/lib/__tests__/media-utils.test.ts)
- [apps/admin/src/features/hotels/__tests__/hotel.api.test.ts](file:///E:/Aurevia-Travels/apps/admin/src/features/hotels/__tests__/hotel.api.test.ts)
- [apps/client/src/features/hotels/__tests__/hotel.api.test.ts](file:///E:/Aurevia-Travels/apps/client/src/features/hotels/__tests__/hotel.api.test.ts)
- [docs/AUREVIA_PRE_DEMO_REMEDIATION_REPORT.md](file:///E:/Aurevia-Travels/docs/AUREVIA_PRE_DEMO_REMEDIATION_REPORT.md)

**Modified:**
- [apps/server/src/config/env.ts](file:///E:/Aurevia-Travels/apps/server/src/config/env.ts) & [env.cookie.test.ts](file:///E:/Aurevia-Travels/apps/server/src/config/__tests__/env.cookie.test.ts)
- [apps/server/src/app.ts](file:///E:/Aurevia-Travels/apps/server/src/app.ts), [render.yaml](file:///E:/Aurevia-Travels/render.yaml), [.env.example](file:///E:/Aurevia-Travels/.env.example)
- [apps/admin/src/lib/api-client.ts](file:///E:/Aurevia-Travels/apps/admin/src/lib/api-client.ts)
- [apps/server/src/modules/hotels/hotel.service.ts](file:///E:/Aurevia-Travels/apps/server/src/modules/hotels/hotel.service.ts) & [room.service.test.ts](file:///E:/Aurevia-Travels/apps/server/src/modules/hotels/__tests__/room.service.test.ts)
- [apps/client/src/lib/media-utils.ts](file:///E:/Aurevia-Travels/apps/client/src/lib/media-utils.ts) & [destinationClient.test.ts](file:///E:/Aurevia-Travels/apps/client/src/features/destinations/__tests__/destinationClient.test.ts)
- [apps/client/src/features/hotels/api/hotel.api.ts](file:///E:/Aurevia-Travels/apps/client/src/features/hotels/api/hotel.api.ts), [HotelsPage.tsx](file:///E:/Aurevia-Travels/apps/client/src/features/hotels/pages/HotelsPage.tsx), [HotelDetailPage.tsx](file:///E:/Aurevia-Travels/apps/client/src/features/hotels/pages/HotelDetailPage.tsx)
- [apps/client/src/features/places/api/place.api.ts](file:///E:/Aurevia-Travels/apps/client/src/features/places/api/place.api.ts), [PlacesPage.tsx](file:///E:/Aurevia-Travels/apps/client/src/features/places/pages/PlacesPage.tsx), [PlaceDetailPage.tsx](file:///E:/Aurevia-Travels/apps/client/src/features/places/pages/PlaceDetailPage.tsx)
- [apps/admin/src/features/hotels/api/hotel.api.ts](file:///E:/Aurevia-Travels/apps/admin/src/features/hotels/api/hotel.api.ts), [apps/admin/src/features/places/api/place.api.ts](file:///E:/Aurevia-Travels/apps/admin/src/features/places/api/place.api.ts)
- [apps/admin/src/features/destinations/pages/DestinationListPage.tsx](file:///E:/Aurevia-Travels/apps/admin/src/features/destinations/pages/DestinationListPage.tsx), [DestinationFormPage.tsx](file:///E:/Aurevia-Travels/apps/admin/src/features/destinations/pages/DestinationFormPage.tsx), and `MediaManager.tsx` in [destinations](file:///E:/Aurevia-Travels/apps/admin/src/features/destinations/components/MediaManager.tsx), [hotels](file:///E:/Aurevia-Travels/apps/admin/src/features/hotels/components/MediaManager.tsx), and [places](file:///E:/Aurevia-Travels/apps/admin/src/features/places/components/MediaManager.tsx)
- [TravelStyleStep.tsx](file:///E:/Aurevia-Travels/apps/client/src/features/trip-planning/components/steps/TravelStyleStep.tsx), [TripReview.tsx](file:///E:/Aurevia-Travels/apps/client/src/features/trip-planning/components/steps/TripReview.tsx), [TripProgress.tsx](file:///E:/Aurevia-Travels/apps/client/src/features/trip-planning/components/TripProgress.tsx)

---

## 3. Verification Results

| Check | Outcome | Details |
|---|---|---|
| **ESLint (`npm run lint`)** | **PASS (`0` errors)** | `packages`: `0` errors; `server`: `0` errors / `127` warnings; `admin`: `0` errors / `44` warnings; `client`: `0` errors / `45` warnings. |
| **TypeScript (`npm run typecheck`)** | **PASS (`0` errors)** | All 5 workspaces passed. |
| **Test Suite (`npm test`)** | **PASS (`388/388`)** | `validation`: `35` (`1` file); `admin`: `39` (`7` files); `client`: `52` (`7` files); `server`: `262` (`23` files) — **38 test files passed**. |
| **Builds (`npm run build`)** | **PASS (chunk warning)** | `shared-types`, `validation`, `admin` (`9.54s`), `client` (`13.89s`, `504.87 kB` chunk warning), `server` (`tsc`). |
| **Runtime & MongoDB** | **PASS** | Single `:5000` listener (`PID 9000`); `GET /api/v1/health` -> `200 OK` (`database: "connected"`); `aurevia_dev` intact (`countries: 1, destinations: 11, hotels: 0, inquiries: 32, places: 0, regions: 2, rooms: 0, users: 10`). |

---

## 4. Dependency Security Audit (`npm audit`)

- `npm audit`: **4 vulnerabilities** (`1` moderate `@vitest/mocker`, `2` critical `tinypool` via `vitest` devDependency; `1` high `zod <4.6.6`).
- `npm audit --omit=dev`: **1 high severity vulnerability** (`zod <4.6.6`, `GHSA-mrhx-c7xc-m3w5` — no non-breaking 3.x fix; requires `zod@4.x` migration).

---

## 5. Remaining Non-Code Blockers & Required Manual Configuration

### Manual Environment Variables Required Before Hosting
1. **Backend (`aurevia-api-staging`):**
   - `MONGODB_URI`: Managed MongoDB Atlas connection string.
   - `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET`: Strong random production secrets (min 32+ chars, unique per env).
   - `CORS_ORIGINS`: Exact comma-separated deployed frontend origins (e.g., `https://aurevia-client-staging.onrender.com,https://aurevia-admin-staging.onrender.com`).
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`: Active Cloudinary credentials (or `MEDIA_STORAGE_PROVIDER=local` only with persistent disk).
   - `TRUST_PROXY=1`, `REFRESH_COOKIE_SAMESITE=none`, `REFRESH_COOKIE_SECURE=true` (pre-set in `render.yaml`; switch to `lax` + `REFRESH_COOKIE_DOMAIN` if using custom subdomains).
2. **Client & Admin Static Sites (`aurevia-client-staging`, `aurevia-admin-staging`):**
   - `VITE_API_BASE_URL`: Full HTTPS API origin + `/api/v1` (e.g., `https://aurevia-api-staging.onrender.com/api/v1`).

### Remaining Non-Code Gaps to Decide Before Client Presentation
- **Demo Inventory & Media Content:** Only `Sonmarg` has destination media (`3` local `/uploads/...` items); the other 6 published destinations have `media: []`, and `hotels` / `places` / `rooms` have `0` docs. Run `npm run migrate:media` (after setting Cloudinary env) and add destination photos in staging Admin before showing the client.
- **Deferred Items (Non-Blocking for Destinations MVP Demo):** `zod` v4 upgrade, `user.service.ts` `$regex` escaping, `forgotPassword` SMTP delivery, `apps/client` vendor chunk splitting (`>500 kB`), and mounting Client `/hotels` & `/places` routes once populated.

---

## 6. Browser QA Status & Manual Testing Checklist

**Automated Browser QA Status:** **BLOCKED** — Chrome remote debugging was unavailable (`C:\Users\babhi\AppData\Local\Google\Chrome\User Data\DevToolsActivePort` does not exist).

Before sharing the staging demo URL with the client, perform this manual checklist in Chrome (Desktop `1280px+` & Mobile `390px`) with DevTools Console & Network tabs open:
1. **Client (`http://localhost:5173`):** Verify Homepage featured destinations & fallback images load (`0` console/4xx/5xx errors); test `/destinations` search, Country -> Region filter, and `/destinations/:slug` media gallery/lightbox & `PlanMyTripModal`.
2. **Build My Trip (`/build-my-trip`):** Step through all 6 steps verifying gold (`accent`) readable contrast on `TripProgress`, `TravelStyleStep`, `BudgetStep`, and `TripReview` confirmation screen, plus inquiry creation.
3. **Customer Auth (`/auth/login`, `/auth/register`):** Verify login/logout, page reload session persistence (`/api/v1/auth/refresh`), and zero horizontal overflow on `390x844` mobile drawer.
4. **Admin (`http://localhost:5174`):** Confirm customer login fails cleanly (`403` / rejected), staff login succeeds, reload restores `/dashboard`, destinations thumbnails/MediaManager load cleanly, and role-based nav links match permissions.

---

## 7. Staging Demo Readiness Assessment

**Verdict: READY FOR STAGING DEMO (Code & Config), PENDING MANUAL ENV/MEDIA SETUP + BROWSER QA**

All verified **P0/P1** code blockers identified in `AUREVIA_FINAL_PRE_DEPLOYMENT_AUDIT.md` (proxy trust, Render cross-origin cookies, `/uploads/...` origin resolution, public room parent-hotel check, broken geo API endpoints, admin refresh exclusion, and Build My Trip dark-contrast UI) are resolved and pass ESLint, TypeScript, **388/388 tests**, and all 5 workspace builds. Remaining actions before external client access are strictly operational: configuring production env secrets/Cloudinary/Atlas, adding cover photos for published demo destinations, and completing the manual browser QA pass.

Waiting for your explicit approval before any staging or production deployment.
