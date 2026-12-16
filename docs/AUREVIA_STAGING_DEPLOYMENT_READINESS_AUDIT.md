# Aurevia Travels — Staging Deployment Readiness & Pre-Deploy Audit

**Date:** December 16, 2026  
**Workspace Root:** `E:\Aurevia-Travels`  
**Phase Completed:** **Phase 1 — Read-Only Deployment Audit & Prerequisite Gate Check**  
**Deployment Executed:** **NO — HALTED BEFORE DEPLOYMENT (Missing Infrastructure, Uncommitted Code, Required Secrets & Paid Plan Approval)**

---

## 1. Executive Summary & Deployment Verdict

**Staging Deployment Status:** **BLOCKED — PREREQUISITES MISSING (Do Not Deploy Yet)**

The application codebase, Render Blueprint ([render.yaml](file:///E:/Aurevia-Travels/render.yaml)), production cookie/CORS/proxy hardening ([env.ts](file:///E:/Aurevia-Travels/apps/server/src/config/env.ts)), health probe ([health.routes.ts](file:///E:/Aurevia-Travels/apps/server/src/modules/health/health.routes.ts)), compiled server entrypoint (`apps/server/dist/src/server.js`), and client/admin API & media resolvers ([api-client.ts](file:///E:/Aurevia-Travels/apps/client/src/lib/api-client.ts), [media-utils.ts](file:///E:/Aurevia-Travels/apps/client/src/lib/media-utils.ts)) are technically ready for Render staging deployment.

However, **Phase 3 (Deployment)** cannot proceed safely right now because:
1. Recent approved homepage redesign & QA fixes are **uncommitted locally** (not pushed to GitHub `origin`).
2. External staging services & secrets (`sync: false` in `render.yaml`) — separate **MongoDB Atlas staging DB**, **Cloudinary staging keys**, fresh **staging JWT secrets**, and live Render URLs — are not provisioned or connected locally.
3. No Render/Git CLI (`git`, `gh`, `render`) or Render plugin account is authenticated on this host.
4. `render.yaml` specifies `plan: starter` (paid Render Node web service plan), requiring explicit approval before provisioning.

Zero local database records, environment files, authentication configs, or source files were modified during this audit.

---

## 2. Phase 1 Read-Only Audit Findings

### 2.1 Git Remote, Branch & Commit State (Observed via `.git`)
- **Remote (`origin`):** `https://github.com/Abhilasha-Bharti/aurevia-travels.git`
- **Current Branch:** `feature/destination-foundation`
- **Latest Local & Remote Tracking Commit:** `a072db7b5da534e6426fd01a11f536132473437a` (`feat(release): staging candidate release for aurevia travels monorepo`)
- **Working Tree Impact:** Because `HEAD` still points to `a072db7b5da534e6426fd01a11f536132473437a`, all approved homepage redesign changes (`apps/client/src/...`) and audit reports are **not yet committed or pushed to GitHub**. Render Git-backed deploys would pull stale `a072db7b...` unless committed and pushed first.
- **CLI Availability:** `git`, `gh`, and `render` are absent from shell `PATH`; zero connected Antigravity plugins (`No installed plugins declare account sign-ins`).

### 2.2 Render Blueprint (`render.yaml`) & Start/Build Verification
Reviewed [render.yaml](file:///E:/Aurevia-Travels/render.yaml):
1. **`aurevia-api-staging` (Node Web Service)**
   - `runtime: node`, `plan: starter` *(paid tier — confirm `starter` vs `free` before provisioning)*.
   - `buildCommand`: `npm install && npm run build -w packages/shared-types && npm run build -w packages/validation && npm run build -w apps/server`.
   - `startCommand`: `npm run start -w apps/server` → executes `node dist/src/server.js`. **Verified:** `apps/server/dist/src/server.js` exists cleanly under `rootDir: "."` ([apps/server/tsconfig.json](file:///E:/Aurevia-Travels/apps/server/tsconfig.json)).
   - `healthCheckPath: /health` → verified mounted at both `/health` and `/api/v1/health` in [app.ts](file:///E:/Aurevia-Travels/apps/server/src/app.ts#L105-L106); returns HTTP `200` when Mongoose `readyState === 1` and HTTP `503` otherwise ([health.routes.ts](file:///E:/Aurevia-Travels/apps/server/src/modules/health/health.routes.ts)).
   - Security & Proxy settings preset cleanly in blueprint: `NODE_ENV=production`, `TRUST_PROXY="1"`, `REFRESH_COOKIE_SAMESITE="none"`, `REFRESH_COOKIE_SECURE="true"`.
2. **`aurevia-client-staging` (Static Site — Customer SPA)**
   - `staticPublishPath: ./apps/client/dist` + SPA rewrite `/* -> /index.html`.
   - Consumes `VITE_API_BASE_URL` at build time; [api-client.ts](file:///E:/Aurevia-Travels/apps/client/src/lib/api-client.ts) & [media-utils.ts](file:///E:/Aurevia-Travels/apps/client/src/lib/media-utils.ts) handle full `https://.../api/v1` URLs and resolve `/uploads/...` paths against the API origin.
3. **`aurevia-admin-staging` (Static Site — Internal Admin SPA)**
   - Optional for internal QA; kept completely separate from `aurevia-client-staging` (zero client links point to Admin URL).

### 2.3 Server Environment Audit (Non-Secret Inspection of `apps/server/.env`)
*(No secret values printed or read into reports.)*
- `NODE_ENV`: `development` | `PORT`: `5000`
- `MONGODB_URI`: `local` host (`127.0.0.1` / `localhost`) — **must NOT be reused for staging; separate Atlas staging URI required.**
- `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET`: Present locally for dev — **generate separate independent 32+ char secrets for Render staging.**
- `CORS_ORIGINS`: Currently `2` local origins (`corsHasHttpsOrigin: false`).
- `TRUST_PROXY`, `REFRESH_COOKIE_SAMESITE`, `REFRESH_COOKIE_SECURE`: `unset` locally (appropriately handled by defaults locally and explicitly configured in `render.yaml` for Render).
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`: **All `false`/missing locally.** Because [env.ts](file:///E:/Aurevia-Travels/apps/server/src/config/env.ts#L232-L247) rejects `NODE_ENV=production` boot when Cloudinary credentials are unset (unless `MEDIA_STORAGE_PROVIDER=local` is forced, which loses uploads on Render deploys), valid staging Cloudinary keys are required.
- Frontend `.env*` files: Neither `apps/client/.env.production` nor `apps/admin/.env.production` exist in Git (correctly handled via Render build-time `VITE_API_BASE_URL` env var rather than hardcoded URLs in repo).

### 2.4 Security, Cookie & CORS Readiness
- Cross-origin Render `.onrender.com` deployment requires `TRUST_PROXY=1`, `REFRESH_COOKIE_SAMESITE=none`, `REFRESH_COOKIE_SECURE=true`, empty `REFRESH_COOKIE_DOMAIN` (host-only cookies; `env.ts` rejects public suffixes like `onrender.com`), and strict HTTPS origins in `CORS_ORIGINS` (`https://aurevia-client-staging.onrender.com[,https://aurevia-admin-staging.onrender.com]`).
- **Known Client Auth Behavior Note:** Unlike Admin (`initAuth`), `apps/client` currently stores access tokens in memory without dispatching a startup silent refresh on full page reload (`authSlice.ts`). That is pre-existing and harmless for browsing/inquiries, though logged-in customers must re-authenticate after a hard browser refresh.
- **Database Safety:** A fresh staging Atlas database will start empty (`0` destinations) unless intentionally populated with safe non-production staging fixtures (never copy personal customer data or inquiries from local DB without sanitization/approval).

---

## 3. Missing Prerequisites Checklist (Required Before Phase 3 Deploy)

Complete every item below before authorizing Render deployment:

| # | Prerequisite | Category | Owner / Action Required |
|---:|---|---|---|
| 1 | **Commit & Push Approved Changes** | Git / Source | Stage, commit, and push the approved homepage redesign changes on `feature/destination-foundation` (or merge to target deploy branch) to `github.com/Abhilasha-Bharti/aurevia-travels` from a terminal with Git credentials. |
| 2 | **Separate Staging MongoDB Atlas DB** | Database | Create an Atlas M0/dedicated cluster & database (e.g. `aurevia_staging`), create a dedicated DB user, allowlist Render outbound IPs / Atlas network access, and copy the `mongodb+srv://...` connection string. |
| 3 | **Independent Staging JWT Secrets** | Security | Generate fresh cryptographically random secrets (`>= 32` chars each) for `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` (distinct from local dev `.env`). |
| 4 | **Cloudinary Staging Credentials** | Media | Provide `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` (dedicated staging folder/account) for `aurevia-api-staging`. |
| 5 | **Render Blueprint Creation & Tier Confirmation** | Hosting / Billing | Connect GitHub repo in Render Blueprint dashboard using `render.yaml`; confirm whether `aurevia-api-staging` uses paid `plan: starter` (\$7/mo) or free tier (note spin-down latency on free tier). |
| 6 | **Cross-Service URLs & CORS Wiring** | Networking | Set `VITE_API_BASE_URL=https://<api-host>.onrender.com/api/v1` on Client (and Admin if deployed), and set `CORS_ORIGINS=https://<client-host>.onrender.com[,https://<admin-host>.onrender.com]` on API. Keep Admin URL private (not linked on Client). |
| 7 | **Non-PII Staging Content Seeding Plan** | Demo Data | Decide whether to create sample published Indian destinations + cover photography in the empty Atlas staging DB (using Admin UI or non-PII fixtures) so external reviewers see live cards rather than empty states. |

---

## 4. Phase 3 & Phase 4 Verification Plan & Rollback Procedure (Once Prerequisites Are Ready)

### Post-Deploy Verification Steps (To Execute Against Hosted Staging URLs Only After Deploy)
1. Verify `GET https://<api-host>/health` and `GET https://<api-host>/api/v1/health` return HTTP `200` with `database: "connected"`.
2. Verify `GET https://<api-host>/api/v1/destinations?limit=50` returns HTTP `200` (published-only filtering intact; `draft` test query ignored).
3. Open `https://<client-host>/` in Chrome (`1440px`, `768px`, `390px`) to inspect hero image loading, CORS clean headers, typography contrast, FAQ accordion, `/build-my-trip` query-param persistence, inquiry submission, and zero console/network errors.
4. Confirm zero exposure of internal Admin links on Client.

### Rollback Plan
1. **Immediate Traffic Rollback in Render:** Use Render Dashboard → Service (`aurevia-api-staging` / `aurevia-client-staging`) → **Deploys** → **Rollback to previous healthy deploy** (`autoDeploy: false` prevents unexpected auto-rollouts).
2. **Git Source Rollback:** Revert to prior tagged staging commit `a072db7b5da534e6426fd01a11f536132473437a` (`git revert`) and trigger manual deploy.
3. **Database Isolation Guarantee:** Because staging points exclusively to a separate MongoDB Atlas staging database (`aurevia_staging`), local `aurevia_dev` and production data remain 100% isolated and unaffected during staging rollbacks.
