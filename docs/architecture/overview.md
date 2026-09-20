# Architecture Overview

## System Architecture

Aurevia Travels uses a **monorepo** with **npm workspaces** containing:

```
aurevia-travels/
├── apps/
│   ├── client/     → Customer-facing React website
│   ├── admin/      → Admin dashboard (scaffold)
│   └── server/     → Node.js/Express API (modular monolith)
├── packages/
│   ├── shared-types/  → TypeScript interfaces, enums
│   └── validation/    → Zod schemas (shared client + server)
└── docs/              → Architecture documentation
```

## Principles

1. **Backend is authoritative** — all business logic, pricing, availability, booking, and payment state is owned by the backend. Clients consume APIs.
2. **AI is advisory** — AI recommendations must be validated by backend business rules and human experts before becoming authoritative.
3. **Data-driven destinations** — the Country → Region → Destination → Place hierarchy is entirely data-driven. Adding new destinations requires only data, not code.
4. **Modular monolith** — domain modules with clean boundaries can be extracted to services later if scale requires it.
5. **Shared contracts** — TypeScript types and Zod validation schemas are shared between client and server to prevent type drift.
6. **Security by default** — Helmet, CORS, rate limiting, JWT auth, RBAC, input validation on every endpoint.

## Technology Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS, Shadcn UI |
| State | Redux Toolkit |
| Routing | React Router v7 |
| HTTP | Axios |
| Animation | Framer Motion (restrained) |
| Backend | Node.js, Express, TypeScript |
| Database | MongoDB, Mongoose |
| Auth | JWT (access + refresh tokens), bcrypt, RBAC |
| Validation | Zod (shared) |
| Logging | Pino + pino-http |
| Security | Helmet, CORS, express-rate-limit |

## Request Flow

```
Client → API Request
  → Request ID middleware
  → Security headers (Helmet)
  → CORS check
  → Rate limiting
  → Body parsing
  → Request logging (Pino HTTP)
  → Route matching
  → Input validation (Zod)
  → Authentication (JWT)
  → Authorization (RBAC)
  → Controller → Service → Repository → Database
  → Response formatting
  → Client
```

## Environment Strategy

| Environment | Purpose |
|-------------|---------|
| development | Local development with hot reload |
| test | Automated test execution |
| staging | Pre-production validation (future) |
| production | Live customer-facing (future) |

Configuration is managed through environment variables. See `.env.example` for all supported variables.
