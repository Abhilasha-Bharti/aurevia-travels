# Testing Guide

## Testing Strategy

| Level | Tool | Scope | When to Write |
|-------|------|-------|---------------|
| Unit | Vitest | Service methods, utilities, validators | Every business logic function |
| Integration | Vitest + Supertest | API endpoints, middleware chains | Every public API endpoint |
| Component | Vitest + React Testing Library | Critical UI interactions | Complex components with state |
| E2E | Playwright (Phase 2+) | Critical user journeys | Booking, payment, auth flows |

---

## Running Tests

```bash
# All tests (all workspaces)
npm run test

# Server tests
npm run test -w apps/server

# Client tests
npm run test -w apps/client

# Watch mode (re-runs on file change)
npm run test:watch -w apps/server

# Coverage report
npm run test -- --coverage -w apps/server
```

---

## Server Tests

### Directory Structure

```
apps/server/src/
└── modules/
    ├── auth/
    │   └── __tests__/
    │       └── auth.service.test.ts     # Unit tests for auth service
    └── health/
        └── __tests__/
            └── health.test.ts           # Integration tests for health endpoint
```

Integration tests for API endpoints may also live in `apps/server/tests/`:

```
apps/server/
└── tests/
    └── auth.integration.test.ts        # Full auth endpoint tests (future)
```

### Unit Test Pattern

Unit tests mock all external dependencies (database, logger, external services):

```typescript
import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock modules BEFORE importing the module under test
vi.mock('../../../modules/users/user.model.js', () => ({
  User: { findOne: vi.fn(), create: vi.fn() },
}));

import { register } from '../auth.service.js';
import { ConflictError } from '../../../core/errors/index.js';

describe('Auth Service — register', () => {
  beforeEach(() => vi.clearAllMocks());

  it('should throw ConflictError when email exists', async () => {
    vi.mocked(User.findOne).mockResolvedValueOnce({ email: 'existing@test.com' });
    // … test body
  });
});
```

### Integration Test Pattern

Integration tests use Supertest to make real HTTP requests against the Express app:

```typescript
import request from 'supertest';
import app from '../../app.js';

describe('Health Endpoint', () => {
  it('GET /api/v1/health → 200', async () => {
    const response = await request(app).get('/api/v1/health').expect(200);
    expect(response.body.success).toBe(true);
  });
});
```

For integration tests requiring a database, use a separate test database:

```bash
# In apps/server/.env.test (not committed)
MONGODB_URI=mongodb://localhost:27017/aurevia_test
```

---

## Client Tests

### Directory Structure

```
apps/client/src/
└── features/
    └── auth/
        └── __tests__/
            ├── LoginPage.test.tsx       # Component tests
            └── authSlice.test.ts        # Redux slice tests
```

### Component Test Pattern

```typescript
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { store } from '@/store';
import { LoginPage } from '../pages/LoginPage';

describe('LoginPage', () => {
  it('should render the login form', () => {
    render(
      <Provider store={store}>
        <MemoryRouter>
          <LoginPage />
        </MemoryRouter>
      </Provider>
    );
    
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
  });
});
```

---

## Testing Principles

1. **Test behavior, not implementation** — test what a function does, not how it does it
2. **Arrange, Act, Assert** — every test follows this structure
3. **One assertion per concept** — multiple `expect` calls are fine, but test one behavior
4. **Mock at the boundary** — mock external systems (DB, HTTP, email), not internal modules
5. **Fast tests first** — unit tests run in milliseconds; integration tests run in seconds
6. **Descriptive test names** — `it('should throw ConflictError when email exists')` reads like documentation
7. **Clean state between tests** — `beforeEach(() => vi.clearAllMocks())` prevents test pollution

---

## Coverage Targets

| Category | Target |
|----------|--------|
| Service layer | 80%+ line coverage |
| Middleware | 90%+ line coverage |
| Utilities | 100% line coverage |
| API endpoints | Every happy path + main error path |

> Coverage is a **floor**, not a goal. A test that doesn't protect against a real regression is worth zero, regardless of coverage percentage.

---

## Vitest Configuration

**Server** (`apps/server/vitest.config.ts`):
```typescript
export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/__tests__/**/*.test.ts', 'tests/**/*.test.ts'],
  },
});
```

**Client** (`apps/client/vitest.config.ts`):
```typescript
export default defineConfig({
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
  },
});
```

---

## Continuous Integration

Tests run automatically on every push via GitHub Actions (Phase 2):

```yaml
# .github/workflows/ci.yml (future)
- name: Run tests
  run: npm run test

- name: Type check
  run: npm run typecheck
```
