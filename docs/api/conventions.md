# API Conventions

## Base URL

```
/api/v1/<resource>
```

## Naming

- **Plural nouns** for resources: `/destinations`, `/users`, `/bookings`
- **Nested resources**: `/destinations/:id/places`
- **Actions**: `/auth/login`, `/auth/register`

## Response Formats

### Success (single resource)
```json
{
  "success": true,
  "data": { ... },
  "meta": { "requestId": "req_...", "timestamp": "..." }
}
```

### Success (paginated list)
```json
{
  "success": true,
  "data": [ ... ],
  "pagination": {
    "page": 1, "limit": 20, "total": 150,
    "totalPages": 8, "hasNext": true, "hasPrev": false
  },
  "meta": { "requestId": "req_...", "timestamp": "..." }
}
```

### Error
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed",
    "details": [{ "field": "email", "message": "Invalid email" }],
    "requestId": "req_..."
  }
}
```

## Query Parameters

| Parameter | Example | Purpose |
|-----------|---------|---------|
| `page` | `?page=2` | Pagination page |
| `limit` | `?limit=20` | Items per page |
| `sort` | `?sort=-createdAt` | Sort field (prefix `-` for desc) |
| `search` | `?search=srinagar` | Full-text search |
| `fields` | `?fields=name,slug` | Field selection |
| Filter | `?isActive=true` | Field-level filtering |

## HTTP Status Codes

| Code | Usage |
|------|-------|
| 200 | Success |
| 201 | Created |
| 204 | No Content (delete) |
| 400 | Validation error |
| 401 | Unauthenticated |
| 403 | Unauthorized |
| 404 | Not found |
| 409 | Conflict |
| 429 | Rate limited |
| 500 | Internal error |

## Authentication

Protected endpoints require `Authorization: Bearer <access_token>` header.

Refresh tokens are sent as HttpOnly cookies.
