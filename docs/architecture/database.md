# Database Architecture

## Technology Choice

**MongoDB 7 via Mongoose 8**

Travel data is inherently semi-structured — accommodation properties vary by type (hotels vs. campsites vs. houseboats), activities have wildly different attribute sets, and requirements evolve rapidly during early development. MongoDB's document model allows schema evolution without migrations while Mongoose provides structure validation and TypeScript support.

---

## Domain Entity Map

```
Country
  └── Region (state/province)
        └── Destination (city/area)
              ├── Place (landmark/attraction)
              ├── Accommodation → Room → RoomRate
              ├── Vehicle (cab, transfer)
              ├── Guide
              ├── Photographer
              └── Experience (activity, sightseeing)

Package → PackageItem (references destinations, accommodations, etc.)

User
  ├── Trip → TripItem → Quote → Booking → Payment
  ├── Review
  ├── Wishlist
  └── CustomerPreference

AuditLog
Notification
```

---

## Geographic Hierarchy

The geographic model is **data-driven** — adding a new state or country requires zero code changes, only data.

```
Country (India, Nepal, Bhutan, Sri Lanka, …)
  → Region (Jammu & Kashmir, Uttarakhand, Rajasthan, Ladakh, …)
    → Destination (Srinagar, Leh, Gulmarg, Pahalgam, Jaipur, …)
      → Place (Dal Lake, Pangong Lake, Mughal Gardens, …)
```

This hierarchy enables:
- Geographic filtering at any level
- Region-specific content (seasons, permits, advisories)
- Destination → supplier associations (guides operate in destinations)

---

## Phase 1 Models (Implemented)

### User

| Field | Type | Notes |
|-------|------|-------|
| `email` | String | Unique, lowercase, indexed |
| `password` | String | bcrypt hashed, `select: false` |
| `firstName` | String | |
| `lastName` | String | |
| `phone` | String | Optional |
| `role` | Enum | customer, admin, super_admin, operations, sales, content_manager, finance |
| `isActive` | Boolean | Default: true |
| `lastLogin` | Date | |
| `refreshToken` | String | Stored hashed, `select: false` |
| `createdAt`, `updatedAt` | Date | Auto via timestamps |

### Country

| Field | Type | Notes |
|-------|------|-------|
| `name` | String | e.g., "India" |
| `code` | String | ISO 3166-1 alpha-2/3, e.g., "IN" |
| `slug` | String | URL-safe, unique |
| `isActive` | Boolean | |

### Region

| Field | Type | Notes |
|-------|------|-------|
| `name` | String | e.g., "Jammu & Kashmir" |
| `slug` | String | URL-safe, unique |
| `country` | ObjectId | ref: Country |
| `description` | String | Optional |
| `isActive` | Boolean | |

### Destination

| Field | Type | Notes |
|-------|------|-------|
| `name` | String | e.g., "Srinagar" |
| `slug` | String | URL-safe, unique |
| `region` | ObjectId | ref: Region |
| `description` | String | Long-form markdown content |
| `shortDescription` | String | Max 300 chars, for cards/listings |
| `coordinates` | Object | `{ latitude, longitude }` |
| `images` | String[] | Cloudinary URLs |
| `coverImage` | String | Hero image URL |
| `isActive` | Boolean | |
| `isFeatured` | Boolean | For homepage feature sections |
| `bestTimeToVisit` | String[] | e.g., `["March", "April"]` |
| `altitude` | Number | Metres above sea level |
| `tags` | String[] | e.g., `["lake", "trekking", "skiing"]` |

---

## Data Principles

1. **Soft deletes** — use `isActive: false` and `deletedAt` rather than hard deletes for user-generated content and bookable entities
2. **Monetary values** stored as integers (paise for INR) to avoid floating-point issues
3. **All monetary values include currency code** — `{ amount: 12500, currency: "INR" }`
4. **Slugs are immutable** once published — changing them breaks URLs and SEO
5. **Audit fields** — all entities have `createdAt`, `updatedAt`, and ideally `createdBy`, `updatedBy`
6. **Select: false** for sensitive fields (password, refreshToken) — never accidentally returned in queries

---

## Indexing Strategy

| Collection | Index | Rationale |
|------------|-------|-----------|
| users | `{ email: 1 }` unique | Login lookup |
| users | `{ role: 1 }` | Admin user listing |
| regions | `{ slug: 1 }` unique | URL routing |
| regions | `{ country: 1 }` | Region listing by country |
| destinations | `{ slug: 1 }` unique | URL routing |
| destinations | `{ region: 1 }` | Destination listing by region |
| destinations | `{ isFeatured: 1, isActive: 1 }` | Homepage queries |

---

## Connection Management

The database connection is managed in `apps/server/src/config/database.ts`:

- **Connection pooling**: Mongoose maintains a pool (default 5 connections)
- **Graceful shutdown**: `disconnectDatabase()` is called on SIGTERM/SIGINT
- **Error handling**: connection errors are logged and cause the process to exit
- **Retry logic**: Mongoose retries connections automatically with `autoReconnect`

---

## Future Models (Phase 2+)

| Model | Purpose |
|-------|---------|
| Place | Landmark/attraction within a destination |
| Accommodation | Hotel, resort, houseboat, campsite |
| Room | Room types within an accommodation |
| RoomRate | Seasonal pricing for rooms |
| Vehicle | Cab, transfer, self-drive options |
| Guide | Licensed local guides |
| Photographer | Photography service providers |
| Experience | Activities, sightseeing, adventures |
| Package | Curated itinerary bundles |
| PackageItem | Items within a package |
| Trip | Customer's planned trip |
| TripItem | Activities/bookings within a trip |
| Quote | Pricing quote for a trip |
| Booking | Confirmed booking |
| Payment | Payment record for a booking |
| Review | Customer review |
| Wishlist | Saved destinations/packages |
| CustomerPreference | Travel preferences for personalization |
| AuditLog | Security and operations audit trail |
| Notification | In-app, email, and push notifications |
