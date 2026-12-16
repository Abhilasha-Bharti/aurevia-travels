# Aurevia Travels — Live Deployment Readiness Audit

**Date:** December 16, 2026  
**Project Root:** `E:\Aurevia-Travels`  
**Audit Mode:** Strictly Read-Only (zero source, env, Git, DNS, or database mutations; zero secret values printed)

---

## Executive Recommendation

# **RECOMMENDATION: NO-GO FOR STAGING DEPLOYMENT**

Codebase runtime hardening and the Render Blueprint structure are ready, **but** live staging infrastructure, external staging credentials (`MONGODB_URI` Atlas, `CLOUDINARY_*`, `CORS_ORIGINS`, `VITE_API_BASE_URL`, independent staging `JWT_*` secrets), Render services, and pushing `136` locally updated files beyond commit `a072db7b5da534e6426fd01a11f536132473437a` are not yet in place.

---

## Live Verification Matrix (Items 1–10)

| # | Audit Item | Classification | Verified Evidence |
|---:|---|---|---|
| 1 | **GitHub remote, branch, latest commit & push status** | **BLOCKED** | Remote `origin`: `https://github.com/Abhilasha-Bharti/aurevia-travels.git` \| Branch: `feature/destination-foundation` \| `HEAD` and `origin/feature/destination-foundation` both sit at `a072db7b5da534e6426fd01a11f536132473437a` (`feat(release): staging candidate release for aurevia travels monorepo`, `2026-10-25T10:57:17Z`). However, **`136` repository files** (including P0 security/proxy fixes, `render.yaml`, and the approved homepage redesign) have mtimes newer than that commit and remain **uncommitted & unpushed**. `git` / `gh` CLIs are also absent from `PATH`. |
| 2 | **Existing Render Blueprint (`render.yaml`) & services** | **VERIFIED READY** | [render.yaml](file:///E:/Aurevia-Travels/render.yaml) configures 3 isolated services: `aurevia-api-staging` (Node web service, `startCommand: npm run start -w apps/server`, verified `apps/server/dist/src/server.js`, `healthCheckPath: /health`), `aurevia-client-staging` (static site `./apps/client/dist`, `/* -> /index.html`), and `aurevia-admin-staging` (static site `./apps/admin/dist`, `/* -> /index.html`). *(Note: API uses paid `plan: starter`; static sites are free tier.)* |
| 3 | **Render service existence & deployment status** | **NOT CONFIGURED** | Live HTTPS GET probes to `https://aurevia-api-staging.onrender.com/health`, `https://aurevia-client-staging.onrender.com/`, and `https://aurevia-admin-staging.onrender.com/` all returned **HTTP `404`** (`server: "cloudflare"`, `x-render-origin-server: null`). `RENDER_API_KEY` is unset (`false`), `render` CLI is unavailable, and zero plugins are connected. |
| 4 | **MongoDB Atlas connection configuration** | **NOT CONFIGURED** | `apps/server/.env` configures a local host (`mongoType: "localhost"`); shell `MONGODB_URI` has no `mongodb+srv://` Atlas URI (`hasAtlasUriInEnv: false`), and `render.yaml` leaves `MONGODB_URI` as `sync: false`. |
| 5 | **Atlas staging database connectivity** | **BLOCKED** | Cannot verify Atlas connectivity because no staging Atlas URI, credentials, or cluster allowlist exist in the environment. *(Local `aurevia_dev` remained untouched.)* |
| 6 | **Cloudinary environment variables** | **MISSING** | `cloudinaryConfigured: false` in `apps/server/.env` and `hasCloudinaryInEnv: false` in shell env. In `render.yaml`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` are `sync: false`. Note [env.ts](file:///E:/Aurevia-Travels/apps/server/src/config/env.ts#L232-L247) throws a fatal startup error under `NODE_ENV=production` if Cloudinary keys are missing (unless local disk storage is forced, which is ephemeral on Render). |
| 7 | **Client staging API base URL** | **NOT CONFIGURED** | Client code ([api-client.ts](file:///E:/Aurevia-Travels/apps/client/src/lib/api-client.ts), [media-utils.ts](file:///E:/Aurevia-Travels/apps/client/src/lib/media-utils.ts)) correctly reads `VITE_API_BASE_URL` at Vite build time, **but** `apps/client/.env.production` is absent and `VITE_API_BASE_URL` in `render.yaml` is `sync: false` with no deployed API URL yet. |
| 8 | **Server environment variable requirements** | **VERIFIED READY** | Required runtime configuration (`NODE_ENV`, `PORT`, `MONGODB_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `CORS_ORIGINS`, `TRUST_PROXY`, `REFRESH_COOKIE_*`, `CLOUDINARY_*`) is strictly documented and enforced at startup by `validateEnv()` in [env.ts](file:///E:/Aurevia-Travels/apps/server/src/config/env.ts) and [.env.example](file:///E:/Aurevia-Travels/.env.example). Non-dev staging secret values simply remain to be supplied in Render (`sync: false`). |
| 9 | **CORS, secure cookies, trust proxy & refresh-token staging config** | **VERIFIED READY** | Blueprint sets `TRUST_PROXY="1"`, `REFRESH_COOKIE_SAMESITE="none"`, `REFRESH_COOKIE_SECURE="true"`, leaves `REFRESH_COOKIE_DOMAIN` unset for host-only cookies, and `validateCookieConfig()` in [env.ts](file:///E:/Aurevia-Travels/apps/server/src/config/env.ts#L131-L197) blocks public suffixes (e.g. `.onrender.com`). [app.ts](file:///E:/Aurevia-Travels/apps/server/src/app.ts) configures `cors` allowlist + proxy hop trust; `validateOrigin` + SHA-256 refresh rotation are active. Live `CORS_ORIGINS` value in Render awaits final staging URLs. *(Client UX note: `apps/client` lacks startup `initAuth` silent refresh on hard page reload—existing behavior.)* |
| 10 | **Publicly accessible staging URL existence** | **MISSING** | Live probes confirmed no hosted staging API, Client, or Admin service is live (`404` on all Render blueprint hostnames), and zero production/staging URLs are configured in client/admin env files. |

---

## Detailed Blocker Breakdown

### 1. Code Synchronization Blocker (`git`)
- Deploying from GitHub today would deploy stale commit `a072db7b5da534e6426fd01a11f536132473437a` (`2026-10-25`) rather than the verified `396/396` passing codebase with homepage & security fixes (`136` newer files present locally).
- **Action Needed:** Commit and push `feature/destination-foundation` (or fast-forward target branch) from a workstation shell with Git & GitHub authentication before triggering Render builds.

### 2. Render Services & Hosting Approval (`render.yaml`)
- None of the 3 services in `render.yaml` exist yet (`HTTP 404` live responses).
- `aurevia-api-staging` specifies `plan: starter` (paid tier on Render); user confirmation of billing plan (`starter` vs `free`) and Render account connection are required before blueprint creation.

### 3. Missing External Staging Infrastructure & Secrets
- **MongoDB Atlas (`MONGODB_URI`):** Separate staging cluster/DB (`aurevia_staging`) + network access + non-production demo data needed (zero local `aurevia_dev` or customer PII reuse).
- **Cloudinary (`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`):** Required by `validateEnv()` for `NODE_ENV=production` startup.
- **Independent JWT Keys (`JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`):** Generate fresh 32+ char secrets solely for staging.
- **Origin & URL Pairing (`CORS_ORIGINS` ↔ `VITE_API_BASE_URL`):** Wire actual assigned HTTPS Render domains once created; keep `aurevia-admin-staging` unlinked from Client.

---

## Go / No-Go Decision

**Decision: NO-GO**

Do **not** initiate deployment until:
1. All local approved updates are committed and pushed to `origin`.
2. Separate MongoDB Atlas staging DB and Cloudinary staging credentials are created.
3. Fresh staging JWT secrets and `render.yaml` plan tier are confirmed and entered into Render.
4. `aurevia-api-staging` boots cleanly with `GET /health` HTTP `200` (`database: "connected"`), followed by Client build with its live `VITE_API_BASE_URL` and API `CORS_ORIGINS` update.
