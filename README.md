# Aurevia Travels

**AI-powered personalized travel platform.**

> Travel, Your Way — Best possible journey within your budget.

## Overview

Aurevia Travels is a travel technology platform that helps customers build personalized journeys based on their budget, preferences, and travel style. Instead of forcing predefined packages, Aurevia understands what the customer wants and constructs the best practical journey.

**Core principles:**
- 🎯 Customer-first journey planning (not package-first selling)
- 💰 Budget-first trip building
- 🤖 AI recommends, backend validates, humans approve
- 🚫 No dead-end travel planning — always provide alternatives

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS, Shadcn UI, Redux Toolkit |
| Backend | Node.js, Express, TypeScript, MongoDB, Mongoose |
| Auth | JWT, bcrypt, RBAC |
| Validation | Zod (shared client/server) |
| Logging | Pino |

## Quick Start

```bash
# Install dependencies
npm install

# Set up environment
cp .env.example apps/server/.env
# Edit apps/server/.env with real JWT secrets

# Start MongoDB (local, Docker, or Atlas)

# Seed initial data
npm run seed

# Start development
npm run dev
```

See [`docs/guides/getting-started.md`](docs/guides/getting-started.md) for full setup instructions.

## Project Structure

```
aurevia-travels/
├── apps/
│   ├── client/           Customer website (React + Vite)  → :5173
│   ├── admin/            Admin dashboard (React + Vite)   → :5174
│   └── server/           Backend API (Express + TS)       → :5000
├── packages/
│   ├── shared-types/     TypeScript types & enums
│   └── validation/       Zod schemas (shared)
└── docs/                 Architecture & guides
```

## Documentation

- [Architecture Overview](docs/architecture/overview.md)
- [API Conventions](docs/api/conventions.md)
- [Getting Started](docs/guides/getting-started.md)
- [Git Workflow](docs/guides/git-workflow.md)

### Architecture Decision Records

- [ADR-001: Monorepo](docs/adr/001-monorepo.md)
- [ADR-002: Modular Monolith](docs/adr/002-modular-monolith.md)
- [ADR-003: Auth Strategy](docs/adr/003-auth-strategy.md)

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start server + client |
| `npm run dev:all` | Start server + client + admin |
| `npm run test` | Run all tests |
| `npm run format` | Format code with Prettier |
| `npm run seed` | Seed database with initial data |

## License

Proprietary — All rights reserved.
