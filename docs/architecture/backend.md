# Backend Architecture

## Technology Stack

| Technology | Purpose | Version |
|------------|---------|---------|
| Node.js | Runtime | ≥20.0.0 |
| Express | HTTP framework | ^4.21.x |
| TypeScript | Type safety | ^5.7.3 |
| Mongoose | ODM / MongoDB client | ^8.10.x |
| Pino | Structured logging | ^9.6.x |
| Zod | Runtime validation | ^3.24.x |
| bcryptjs | Password hashing | ^2.4.x |
| jsonwebtoken | JWT tokens | ^9.0.x |
| Helmet | Security headers | ^8.0.x |
| Vitest | Testing | ^3.0.x |

---

## Directory Structure

```
apps/server/src/
├── config/                   # Environment + database configuration
│   ├── env.ts                # Centralized env var access
│   ├── database.ts           # Mongoose connection helpers
│   └── index.ts              # Re-exports
├── core/                     # Cross-cutting infrastructure
│   ├── errors/               # AppError hierarchy + custom error classes
│   │   └── index.ts
│   ├── logger/               # Pino logger instance
│   │   └── index.ts
│   ├── middleware/           # Global Express middleware
│   │   ├── authenticate.ts   # JWT access token verification
│   │   ├── authorize.ts      # RBAC permission check
│   │   ├── errorHandler.ts   # Global error handler (must be last)
│   │   ├── requestId.ts      # UUID per request (correlation)
│   │   └── validate.ts       # Zod schema validation middleware
│   └── types/
│       └── express.d.ts      # Augments express.Request with user, requestId
├── modules/                  # Domain modules (one per business domain)
│   ├── auth/                 # Authentication + session management
│   ├── users/                # User management
│   ├── destinations/         # Geographic hierarchy + destinations
│   ├── health/               # Health check endpoint
│   └── …                     # Future modules added here
├── shared/                   # Shared utilities across modules
│   └── utils/
│       ├── jwt.ts            # Token generation + verification
│       └── response.ts       # sendSuccess / sendPaginated / sendNoContent
├── app.ts                    # Express app setup (middleware, routes)
└── server.ts                 # Entry point — DB connect, listen, graceful shutdown
```

---

## Module Structure

Every domain module follows the same pattern:

```
modules/<domain>/
├── <domain>.controller.ts    # HTTP handler — parse request, call service, format response
├── <domain>.service.ts       # Business logic — the authoritative layer
├── <domain>.repository.ts    # Data access — Mongoose queries (for larger modules)
├── <domain>.model.ts         # Mongoose schema and model
├── <domain>.routes.ts        # Express Router — endpoint + middleware definitions
├── <domain>.validation.ts    # Zod schemas (or imported from @aurevia/validation)
├── <domain>.types.ts         # Module-specific TypeScript types
└── __tests__/
    └── <domain>.service.test.ts
```

> **Phase 1 note:** The `auth` module combines the service and controller into `auth.service.ts` for simplicity. Larger modules will use the full split.

---

## Request Lifecycle

```
HTTP Request
  ↓
requestId middleware       — assigns UUID, attaches to req.requestId
  ↓
helmet                     — sets security headers
  ↓
cors                       — validates origin
  ↓
rateLimit                  — enforces request limits per IP
  ↓
body parsers               — parse JSON + URL-encoded bodies
  ↓
cookieParser               — parse cookies (refresh tokens)
  ↓
pinoHttp logger            — log the request/response
  ↓
Route matched
  ↓
validate(schema)           — Zod validates req.body / req.params / req.query
  ↓
authenticate               — verify JWT access token, attach req.user
  ↓
authorize('resource:action')  — RBAC check against req.user.role
  ↓
Controller / Service       — business logic
  ↓
sendSuccess / sendPaginated  — consistent JSON response
  ↓
errorHandler               — catches any thrown errors, formats error response
```

---

## Error Handling

All application errors extend `AppError`:

```typescript
AppError (base)
├── ValidationError    (HTTP 400) — Zod validation failures
├── AuthenticationError (HTTP 401) — missing or invalid JWT
├── AuthorizationError  (HTTP 403) — insufficient RBAC permissions
├── NotFoundError       (HTTP 404) — resource not found
├── ConflictError       (HTTP 409) — duplicate resource
├── RateLimitError      (HTTP 429) — rate limit exceeded
└── InternalError       (HTTP 500) — unexpected server errors
```

The global `errorHandler` middleware catches all errors and returns:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed",
    "details": [
      { "field": "email", "message": "Invalid email format" }
    ],
    "requestId": "req_abc123"
  }
}
```

Stack traces are **never** sent in production responses.

---

## Logging

- **Library:** Pino (structured JSON logging)
- **HTTP logging:** pino-http middleware (auto-logs all requests + response time)
- **Log levels:** error, warn, info, debug (controlled via `LOG_LEVEL` env var)
- **Correlation:** every log entry includes `requestId` for tracing
- **Development:** pino-pretty for human-readable colorized output
- **Production:** raw JSON for log aggregation systems (Datadog, CloudWatch, etc.)

**Usage:**

```typescript
import { logger } from '../../core/logger/index.js';

logger.info({ userId }, 'User registered');
logger.error({ err }, 'Unexpected error in payment module');
```

---

## Adding a New Module

1. Create `src/modules/<name>/` directory
2. Define the Mongoose model in `<name>.model.ts`
3. Add shared types to `packages/shared-types/src/models/<name>.ts`
4. Add Zod schemas to `packages/validation/src/<name>.schema.ts`
5. Implement `<name>.service.ts` (business logic)
6. Implement `<name>.routes.ts` (route definitions)
7. Register routes in `src/app.ts`
8. Add unit tests to `<name>/__tests__/`

---

## Conventions

- **Imports** use `.js` extension for ESM compatibility (`import { X } from './file.js'`)
- **Async errors** are caught with try/catch and passed to `next(error)`
- **Database queries** never leak to the service layer — use a repository or model methods
- **Response shape** is always `sendSuccess` / `sendPaginated` — never `res.json()` directly
- **Secrets** never in source code — always via environment variables
