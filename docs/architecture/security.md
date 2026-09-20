# Security Architecture

## Security Layers

| Layer | Implementation | Purpose |
|-------|---------------|---------|
| **Security Headers** | Helmet.js | CSP, HSTS, X-Frame-Options, X-Content-Type, etc. |
| **CORS** | `cors` package | Whitelist allowed origins per environment |
| **Rate Limiting** | `express-rate-limit` | Prevent abuse and brute-force |
| **Input Validation** | Zod schemas | Validate every request body/param/query |
| **Authentication** | JWT (short-lived access tokens) | Verify identity |
| **Authorization** | RBAC middleware | Verify permissions |
| **Password Security** | bcrypt (12 rounds) | Protect stored credentials |
| **Cookie Security** | HttpOnly, Secure, SameSite=Strict | Protect refresh tokens |
| **Request IDs** | UUID per request | Audit trail and correlation |
| **Audit Logging** | Pino structured logging | Security-relevant event tracking |
| **Error Sanitization** | Custom error handler | No stack traces in production |

---

## Authentication

### Token Strategy

| Token | Type | Lifetime | Storage |
|-------|------|----------|---------|
| Access Token | JWT | 15 minutes | Redux store (client memory) |
| Refresh Token | JWT | 7 days | HttpOnly Secure cookie |

**Why this approach:**
- Access tokens never touch disk or localStorage (XSS-resistant)
- Refresh tokens in HttpOnly cookies are inaccessible to JavaScript (XSS-resistant)
- Short-lived access tokens limit the damage window if intercepted
- Token rotation on every refresh (new refresh token issued each time)

### Token Rotation + Reuse Detection

On refresh:
1. Old refresh token is verified
2. A **new** refresh token is generated and stored
3. The old token is invalidated in the database

If a refresh token is reused (potential token theft):
1. All refresh tokens for that user are immediately invalidated
2. The user is logged out of all sessions
3. The security event is logged

### Registration Flow

```
POST /api/v1/auth/register
  → Validate with Zod (email, password strength, name)
  → Check for existing email (ConflictError if taken)
  → Create user (password hashed via pre-save hook — bcrypt 12 rounds)
  → Generate access token (JWT, 15m)
  → Generate refresh token (JWT, 7d)
  → Store refresh token on user document
  → Set refresh token as HttpOnly cookie
  → Return { user, accessToken }
```

### Login Flow

```
POST /api/v1/auth/login
  → Validate with Zod
  → Find user by email (isActive: true)
  → Compare password with bcrypt.compare()
  → If mismatch → AuthenticationError ("Invalid email or password")
  → Generate new token pair
  → Update lastLogin + store new refresh token
  → Set refresh token cookie
  → Return { user, accessToken }
```

---

## Authorization (RBAC)

### Role Hierarchy

| Role | Description |
|------|-------------|
| `customer` | End users — browse, plan, book |
| `admin` | Full platform administration |
| `super_admin` | System-level — role management, audit access |
| `operations` | Trip operations, supplier management |
| `sales` | Leads, quotes, customer communication |
| `content_manager` | CMS, destinations, experiences |
| `finance` | Payments, refunds, financial reports |

### Permission Model

Permissions follow the pattern `resource:action`:

```
destinations:read
destinations:create
destinations:update
destinations:delete
users:manage
roles:manage
bookings:read
bookings:create
bookings:approve
payments:process
```

### Usage in Routes

```typescript
// Public endpoint
router.get('/', controller.list);

// Authenticated endpoint
router.get('/me', authenticate, controller.profile);

// Permission-protected endpoint
router.post('/', authenticate, authorize('destinations:create'), controller.create);

// Admin-only endpoint
router.delete('/:id', authenticate, authorize('users:manage'), controller.delete);
```

---

## Environment Security

### Secrets Management

- **Never commit secrets** — `.env` is in `.gitignore`
- Use `.env.example` with placeholder values as the template
- Production secrets must use a secrets manager (AWS Secrets Manager, Vault, etc.)
- JWT secrets must be at least 256-bit random values

### Required Secrets

```bash
JWT_ACCESS_SECRET=<minimum 32 random chars>
JWT_REFRESH_SECRET=<minimum 32 random chars, different from access>
MONGODB_URI=<connection string>
```

### Generate Secure Secrets

```bash
# Node.js
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"

# OpenSSL
openssl rand -hex 64
```

---

## Input Validation

Every endpoint that accepts input has a Zod schema:

```typescript
// Validation applied at route level
router.post('/register', validate(registerSchema), authService.register);
router.post('/login', validate(loginSchema), authService.login);
```

The `validate` middleware:
1. Parses the request body against the schema
2. On failure: returns `400 ValidationError` with field-level details
3. On success: replaces `req.body` with the parsed (sanitized) data

This prevents:
- SQL/NoSQL injection (untrusted strings never used raw in queries)
- Type coercion attacks
- Oversized payloads (combined with body-parser limits)

---

## Security Headers (Helmet)

Helmet sets the following headers automatically:

| Header | Value |
|--------|-------|
| `Content-Security-Policy` | Prevents XSS attacks |
| `Strict-Transport-Security` | Forces HTTPS |
| `X-Frame-Options` | Prevents clickjacking |
| `X-Content-Type-Options` | Prevents MIME sniffing |
| `Referrer-Policy` | Controls referrer information |
| `X-Permitted-Cross-Domain-Policies` | Controls cross-domain access |

---

## Rate Limiting

Default configuration:

```typescript
rateLimit({
  windowMs: 15 * 60 * 1000,  // 15 minutes
  max: 100,                    // 100 requests per window per IP
})
```

For production, auth endpoints should have stricter limits:

```typescript
// Planned for Phase 2
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,  // 10 login attempts per 15 minutes
  skipSuccessfulRequests: true,
});
```

---

## Password Security

- **Algorithm:** bcrypt with 12 rounds (≈300ms per hash — intentionally slow)
- **Hashing:** done in a `pre('save')` Mongoose hook, never in application code
- **Comparison:** `bcrypt.compare()` — constant-time to prevent timing attacks
- **Minimum requirements:** 8+ chars, uppercase, lowercase, and number (Zod validation)
- **Max length:** 128 chars (prevents bcrypt's 72-byte truncation from being exploited)

---

## Planned Security Improvements (Phase 2+)

- [ ] Auth endpoint-specific rate limiting
- [ ] Account lockout after N failed login attempts
- [ ] Email verification on registration
- [ ] Password reset flow with time-limited tokens
- [ ] Session management (list + revoke active sessions)
- [ ] Two-factor authentication (TOTP)
- [ ] API key authentication for service-to-service calls
- [ ] `npm audit` in CI pipeline
- [ ] Dependency vulnerability scanning (Snyk or GitHub Dependabot)
- [ ] Penetration testing before production launch
