# ADR-002: Modular Monolith Backend

**Status:** Accepted  
**Date:** 2026-09-08  
**Decision makers:** Technical Lead

## Context

The backend needs to support multiple domain areas (auth, destinations, accommodations, bookings, payments, etc.) while remaining manageable for a small team.

Options considered:
1. **Microservices** — separate services per domain
2. **Monolith** — single application with no internal structure
3. **Modular monolith** — single application with clean module boundaries

## Decision

**Modular monolith with domain modules.**

## Rationale

- **Microservices are premature** — no demonstrated need for independent deployment, separate databases, or service-to-service communication at current scale
- **Unstructured monolith risks spaghetti** — without module boundaries, code becomes tangled quickly
- **Modular monolith** provides clean boundaries while avoiding distributed system complexity
- **Extraction-ready** — modules with clear interfaces can be extracted to services later if load patterns require it

## Module Pattern

Each domain module follows a consistent internal structure:

```
modules/<domain>/
├── <domain>.routes.ts        # Route definitions
├── <domain>.service.ts       # Business logic
├── <domain>.model.ts         # Mongoose model
├── <domain>.validation.ts    # Zod schemas (or uses @aurevia/validation)
├── <domain>.types.ts         # Module-specific types
└── __tests__/                # Unit tests
```

Request flow: **Route → Validate → Authenticate → Authorize → Service → Model → Response**

## Logging

**Pino** is used for structured logging instead of Winston + Morgan, keeping the logging stack simple with a single library. `pino-http` provides request logging that integrates naturally with the base Pino logger.

## Audit Fields

`createdBy` and `updatedBy` fields are NOT applied to every entity. They are used only where business auditing actually requires them (e.g., bookings, payments, role changes). Timestamps (`createdAt`, `updatedAt`) are automatically managed by Mongoose on all entities.

## Consequences

- All backend code lives in `apps/server/`
- Domain logic is encapsulated within `src/modules/<domain>/`
- Core infrastructure (errors, middleware, logger) is shared via `src/core/`
- Modules communicate through direct function calls, not HTTP or message queues
- Future modules can be added without modifying existing ones
