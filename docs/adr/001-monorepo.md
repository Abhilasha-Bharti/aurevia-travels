# ADR-001: Monorepo with npm Workspaces

**Status:** Accepted  
**Date:** 2026-09-08  
**Decision makers:** Technical Lead

## Context

Aurevia Travels requires multiple applications:
- Customer website (`apps/client`)
- Admin dashboard (`apps/admin`)
- Backend API server (`apps/server`)
- Shared type definitions and validation schemas
- Future: mobile app

We needed to decide between:
1. **Multi-repo** — separate Git repositories per app
2. **Monorepo** — single repository with npm workspaces

## Decision

**Monorepo with npm workspaces.**

## Rationale

- **Team size is small** — operational overhead of managing 5+ repos is not justified
- **Shared code** — TypeScript types and Zod validation schemas are shared between client and server; npm workspaces enable this without publishing to a registry
- **Atomic commits** — API changes that affect both client and server can be committed atomically
- **Single CI/CD pipeline** — one pipeline to lint, test, and build everything
- **Developer experience** — one clone, one `npm install`, all apps ready
- **Migration path** — monorepo → multi-repo is straightforward if needed later

## Trade-offs

- Larger repository clone size
- Requires discipline to maintain workspace boundaries
- CI/CD needs to be selective about what to build on changes (future optimization)

## Consequences

- All Aurevia applications live under `apps/`
- Shared packages live under `packages/`
- Root `package.json` defines workspace scripts for `dev`, `build`, `test`, `lint`
- Dependencies shared where possible, app-specific where needed
