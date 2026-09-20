# Getting Started

## Prerequisites

- **Node.js** ≥ 20.x
- **npm** ≥ 10.x
- **MongoDB** (local, Docker, or Atlas)
- **Git** ≥ 2.x

## Quick Start

```bash
# 1. Clone the repository
git clone <repo-url> aurevia-travels
cd aurevia-travels

# 2. Install all dependencies (across all workspaces)
npm install

# 3. Set up environment variables
cp .env.example apps/server/.env
# Edit apps/server/.env — set real JWT secrets (min 32 chars each)

# 4. Start MongoDB
# Option A: Local MongoDB
mongod

# Option B: Docker
docker run -d -p 27017:27017 --name aurevia-mongo mongo:7

# Option C: MongoDB Atlas
# Set MONGODB_URI in .env to your Atlas connection string

# 5. Seed initial data
npm run seed

# 6. Start development servers
npm run dev           # Starts server (:5000) + client (:5173)
npm run dev:admin     # Starts admin (:5174) separately
npm run dev:all       # Starts all three
```

## Verifying the Setup

1. **Health check**: `GET http://localhost:5000/api/v1/health`
2. **Client**: Open `http://localhost:5173`
3. **Admin**: Open `http://localhost:5174`

## Available Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start server + client |
| `npm run dev:server` | Start server only |
| `npm run dev:client` | Start client only |
| `npm run dev:admin` | Start admin only |
| `npm run dev:all` | Start server + client + admin |
| `npm run test` | Run all tests |
| `npm run lint` | Run ESLint |
| `npm run format` | Format with Prettier |
| `npm run seed` | Seed database |

## Project Structure

```
apps/client/    → Customer website (React + Vite)
apps/admin/     → Admin dashboard (React + Vite)
apps/server/    → Backend API (Express + TypeScript)
packages/       → Shared types and validation
docs/           → Architecture documentation
```

See `docs/architecture/overview.md` for detailed architecture.
