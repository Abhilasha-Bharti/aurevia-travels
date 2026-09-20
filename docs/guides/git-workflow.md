# Git Workflow

## Branching Strategy

```
main                          ← Production-ready code
└── develop                   ← Integration branch
    ├── feature/auth-system
    ├── feature/destination-crud
    ├── fix/login-redirect
    ├── refactor/api-layer
    └── chore/update-deps
```

## Branch Naming

| Prefix | Usage |
|--------|-------|
| `feature/` | New features |
| `fix/` | Bug fixes |
| `refactor/` | Code restructuring |
| `docs/` | Documentation |
| `test/` | Test additions |
| `chore/` | Maintenance, dependencies |

## Commit Convention

We use **Conventional Commits**. The format is enforced by commitlint + Husky.

```
<type>: <description>

[optional body]
```

### Types

| Type | Purpose |
|------|---------|
| `feat` | New feature |
| `fix` | Bug fix |
| `refactor` | Code restructuring |
| `docs` | Documentation |
| `test` | Tests |
| `chore` | Maintenance |
| `style` | Formatting |
| `perf` | Performance |
| `ci` | CI/CD |
| `build` | Build system |

### Examples

```
feat: add user registration endpoint
fix: correct JWT refresh token cookie path
refactor: extract validation middleware
docs: add API conventions documentation
test: add auth service unit tests
chore: update Express to 4.21
```

## Never Commit

- `.env` files (secrets)
- `node_modules/`
- `dist/` / `build/`
- IDE-specific files
- OS files (`.DS_Store`, `Thumbs.db`)
