# Frontend Architecture

## Technology Stack

| Technology | Purpose | Version |
|------------|---------|---------|
| React 19 | UI library | ^19.0.0 |
| TypeScript | Type safety | ^5.7.3 |
| Vite | Build tool + dev server | ^6.1.0 |
| Tailwind CSS | Styling | ^3.4.x |
| Shadcn UI | Component primitives | — |
| Redux Toolkit | State management | ^2.5.x |
| React Router v7 | Routing | ^7.2.x |
| Axios | HTTP client | ^1.7.x |
| Framer Motion | Animations | ^12.x |

---

## Directory Structure

```
apps/client/src/
├── api/                # API client layer — Axios instances + interceptors
│   ├── client.ts       # Base Axios instance with auth interceptors
│   └── auth.api.ts     # Auth-specific endpoint functions
├── app/                # App shell
│   ├── providers.tsx   # Root providers (Redux, future: theme, i18n)
│   └── router.tsx      # Route definitions
├── components/         # Shared reusable UI components
│   ├── ui/             # Design system primitives (Button, Input, Card, …)
│   └── layout/         # Layout components (Header, Footer, RootLayout, AuthLayout)
├── features/           # Self-contained feature modules
│   ├── auth/           # Auth feature
│   │   ├── components/ # Auth-specific UI (AuthGuard, etc.)
│   │   ├── hooks/      # Auth-specific hooks
│   │   ├── pages/      # LoginPage, RegisterPage
│   │   └── index.ts    # Feature public API (barrel export)
│   ├── destinations/   # Destination discovery (future)
│   └── trips/          # Trip planning (future)
├── hooks/              # Shared custom hooks (useAuth, useDebounce, etc.)
├── lib/                # Utilities and helpers
│   └── utils.ts        # cn() helper (clsx + tailwind-merge)
├── store/              # Redux store
│   ├── index.ts        # Store configuration + type exports
│   └── slices/
│       └── authSlice.ts
├── styles/
│   └── index.css       # Global styles + CSS custom properties
├── main.tsx            # App entry point
└── vite-env.d.ts       # Vite type declarations
```

---

## Architecture Principles

### 1. Feature-First Organization

Features are self-contained modules. Everything a feature needs (components, hooks, pages, local state) lives inside `src/features/<name>/`. Features expose a public API via `index.ts`.

```
features/auth/
├── components/
│   └── AuthGuard.tsx     # Route guard component
├── hooks/
│   └── useAuth.ts        # Convenience hook
├── pages/
│   ├── LoginPage.tsx
│   └── RegisterPage.tsx
└── index.ts              # export { AuthGuard, useAuth }
```

Features **must not** import from other features. They communicate through the shared store or via parent components.

### 2. API Layer Isolation

**All API calls must go through `src/api/`**. Components and hooks must never call `axios` directly.

```typescript
// ✅ Correct — through the API layer
const response = await authApi.login(credentials);

// ❌ Wrong — direct axios call
const response = await axios.post('/api/v1/auth/login', credentials);
```

The `api/client.ts` handles:
- Base URL configuration
- Attaching the access token from Redux store (via interceptor)
- Automatic token refresh on 401 responses
- Centralized error handling

### 3. State Management Rules

- **Server state**: fetched via async thunks in Redux slices
- **UI state**: local `useState` in components (form values, toggles)
- **Global app state**: Redux (auth, user preferences, notifications)
- **URL state**: React Router search params for filters/pagination

### 4. Component Hierarchy

```
Pages           → Compose features, handle routing
Features        → Business logic, connect to store, data fetching
Components/UI   → Dumb, presentational, props-driven
```

Components below Page level should be **dumb by default** — receive data via props and emit events. Business logic belongs in features.

---

## Design System

### Aurevia Design Tokens (Tailwind config)

| Token | Value | Usage |
|-------|-------|-------|
| `primary.DEFAULT` | `#0B2345` | Deep navy — brand primary |
| `accent.DEFAULT` | `#D4AF37` | Champagne gold — accent, CTA |
| `surface.dark` | `#0A1628` | Page background |
| `surface.card` | `#111D2E` | Card backgrounds |
| `surface.elevated` | `#162336` | Elevated surfaces, modals |

### Typography

- **Headings** (`font-heading`): Playfair Display — editorial luxury feel
- **Body** (`font-body`): Inter — clean, readable
- **Display/Accent** (`font-display`): Outfit — modern, premium

### CSS Custom Properties

All tokens are also exposed as CSS custom properties in `styles/index.css`:

```css
:root {
  --color-primary: 210 67% 15%;       /* hsl */
  --color-accent: 43 58% 52%;
  --background: var(--color-surface-dark);
  /* ... */
}
```

---

## Routing

Routes are defined in `src/app/router.tsx`. The router uses nested layouts:

```
/                  → RootLayout  → Home (placeholder)
/auth/login        → AuthLayout  → LoginPage
/auth/register     → AuthLayout  → RegisterPage
/destinations      → RootLayout  → DestinationsPage (future)
/trips             → RootLayout  → TripsPage (future)
```

### Protected Routes (Phase 2+)

Protected routes will wrap with `<AuthGuard>` which reads the Redux auth state and redirects to `/auth/login` if unauthenticated.

```tsx
<Route element={<AuthGuard><RootLayout /></AuthGuard>}>
  <Route path="/dashboard" element={<Dashboard />} />
</Route>
```

---

## Coding Conventions

1. **Named exports** for components — avoid default exports except for pages
2. **`.tsx` extension** for files containing JSX, `.ts` for pure logic
3. **Props interfaces** defined above the component, not inline
4. **Import alias** — use `@/` for `src/` (configured in `tsconfig.app.json` and `vite.config.ts`)
5. **No hardcoded strings** for user-facing text — use constants files

---

## Adding a New Feature

1. Create `src/features/<name>/` directory
2. Add `pages/`, `components/`, `hooks/` subdirectories as needed
3. Export the public API from `src/features/<name>/index.ts`
4. Add routes to `src/app/router.tsx`
5. Add API functions to `src/api/<name>.api.ts`
6. Add a Redux slice to `src/store/slices/<name>Slice.ts` if global state is needed
7. Register the slice in `src/store/index.ts`
