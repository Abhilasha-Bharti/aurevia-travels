# Development Guide

## Prerequisites

| Tool | Minimum Version | Install |
|------|----------------|---------|
| Node.js | 20.0.0 | [nodejs.org](https://nodejs.org) |
| npm | 10.0.0 | Included with Node.js |
| MongoDB | 6.0+ | [mongodb.com](https://www.mongodb.com/try/download/community) or Docker |
| Git | 2.30+ | [git-scm.com](https://git-scm.com) |

---

## Project Setup

```bash
# 1. Clone the repository
git clone <repo-url>
cd aurevia-travels

# 2. Install all workspace dependencies
npm install

# 3. Set up environment variables
cp .env.example apps/server/.env
# Edit apps/server/.env and fill in real values (MongoDB URI, JWT secrets)

# 4. Start MongoDB (if using Docker)
docker run -d --name aurevia-mongo -p 27017:27017 mongo:7

# 5. Seed initial data (admin user + sample destinations)
npm run seed

# 6. Start development servers
npm run dev          # Server (port 5000) + Client (port 5173)
# or individually:
npm run dev:server   # Backend only
npm run dev:client   # Client only
npm run dev:admin    # Admin only
npm run dev:all      # All three concurrently
```

---

## Environment Variables

Copy `.env.example` to `apps/server/.env` and fill in:

```bash
# Required
JWT_ACCESS_SECRET=<generate with: node -e "console.log(require('crypto').randomBytes(64).toString('hex'))">
JWT_REFRESH_SECRET=<different random value>
MONGODB_URI=mongodb://localhost:27017/aurevia_dev

# Optional (defaults provided)
PORT=5000
NODE_ENV=development
API_VERSION=v1
CORS_ORIGINS=http://localhost:5173,http://localhost:5174
LOG_LEVEL=debug
```

---

## Running Tests

```bash
# Run all tests
npm run test

# Run server tests only
npm run test -w apps/server

# Run server tests in watch mode
npm run test:watch -w apps/server

# Run client tests only
npm run test -w apps/client

# Run with coverage
npm run test -- --coverage -w apps/server
```

---

## TypeScript

```bash
# Type-check all workspaces
npm run typecheck

# Type-check a specific workspace
npm run typecheck -w apps/server
npm run typecheck -w apps/client
npm run typecheck -w apps/admin
```

---

## Code Quality

```bash
# Format all files (Prettier)
npm run format

# Check formatting without changing files
npm run format:check

# Lint TypeScript/TSX files
npm run lint
```

---

## Building

```bash
# Build all packages and apps
npm run build

# Build a specific app
npm run build -w apps/server
npm run build -w apps/client
```

---

## Adding Dependencies

Always add dependencies to the correct workspace:

```bash
# Add to a specific app
npm install <package> -w apps/server
npm install <package> -w apps/client

# Add as devDependency
npm install <package> --save-dev -w apps/server

# Add to a shared package
npm install <package> -w packages/shared-types
```

> ⚠️ Never install packages at the root unless they are workspace-level tooling (e.g., Prettier, Husky, ESLint).

---

## Debugging

### Server Debugging (VS Code)

Add to `.vscode/launch.json`:

```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "name": "Debug Server",
      "type": "node",
      "request": "launch",
      "runtimeExecutable": "tsx",
      "runtimeArgs": ["watch"],
      "args": ["apps/server/src/server.ts"],
      "cwd": "${workspaceFolder}",
      "env": {
        "NODE_ENV": "development"
      },
      "console": "integratedTerminal",
      "skipFiles": ["<node_internals>/**"]
    }
  ]
}
```

### Viewing Logs

Server uses Pino for structured logging. In development, logs are pretty-printed by pino-pretty automatically.

```bash
# Filter logs by level
npm run dev:server 2>&1 | grep '"level":50'  # errors only
```

### MongoDB

```bash
# Connect with mongosh
mongosh mongodb://localhost:27017/aurevia_dev

# List collections
show collections

# Query users
db.users.find({}, { email: 1, role: 1 })

# Query destinations
db.destinations.find({ isFeatured: true })
```

---

## Common Issues

### Port already in use

```bash
# Find what's using port 5000
netstat -ano | findstr :5000    # Windows
lsof -i :5000                   # Mac/Linux

# Kill the process
taskkill /PID <pid> /F          # Windows
kill -9 <pid>                   # Mac/Linux
```

### Module not found errors (workspace packages)

If `@aurevia/shared-types` or `@aurevia/validation` aren't found:

```bash
# Re-link workspace packages
npm install

# Or force rebuild the packages
npm run build -w packages/shared-types
npm run build -w packages/validation
```

### TypeScript errors after adding new types

Since shared packages are consumed as source (not compiled in dev), TypeScript may need a restart if you change shared-types:

```bash
# In VS Code: Ctrl+Shift+P → TypeScript: Restart TS Server
# Or just re-run typecheck:
npm run typecheck
```

### MongoDB connection failed

Check that MongoDB is running:

```bash
# Check MongoDB service
mongosh --eval "db.adminCommand({ ping: 1 })"

# Restart Docker container
docker start aurevia-mongo
```
