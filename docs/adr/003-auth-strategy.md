# ADR-003: Authentication Strategy

**Status:** Accepted  
**Date:** 2026-09-08  
**Decision makers:** Technical Lead

## Context

Aurevia needs authentication for customers, admin users, and internal roles. The auth system must:
- Support multiple user roles (customer, admin, operations, sales, etc.)
- Be secure by default
- Work across web client, admin dashboard, and future mobile app
- Not be unnecessarily complex for Phase 1

## Decision

**JWT-based authentication with access + refresh token pair and role-based access control (RBAC).**

## Token Strategy

| Token | Type | Lifetime | Storage |
|-------|------|----------|---------|
| Access Token | JWT (signed) | 15 minutes | Client memory (Redux store) |
| Refresh Token | JWT (signed) | 7 days | HttpOnly, Secure, SameSite=Strict cookie |

### Why this approach

- **Short-lived access tokens** limit the damage if a token is compromised
- **Refresh tokens in HttpOnly cookies** are inaccessible to JavaScript (XSS protection)
- **Token rotation** — each refresh generates a new refresh token, invalidating the old one
- **Reuse detection** — if a previously-used refresh token is presented, all tokens for that user are invalidated (potential theft detected)
- **Stateless verification** — access tokens are verified without a database lookup on every request

## RBAC

Permissions are defined as `resource:action` strings (e.g., `destinations:create`, `bookings:approve`).

Roles map to a set of permissions. The mapping is defined in code (`@aurevia/shared-types`) and enforced by the backend `authorize` middleware.

**Phase 1 scope:**
- User model with password hashing (bcrypt, 12 rounds)
- Register, Login, Refresh, Logout endpoints
- JWT verification middleware
- RBAC middleware
- 7 predefined roles with default permissions

**NOT in Phase 1:**
- Dynamic role management (admin creating custom roles)
- Permission overrides per user
- Multi-factor authentication
- OAuth / social login
- Password reset flow

## Consequences

- Backend is authoritative for authentication and authorization
- Frontend route protection is a UX convenience, not a security boundary
- All protected API endpoints require valid access token + role check
- Refresh tokens are scoped to `/api/v1/auth` path to limit cookie transmission
