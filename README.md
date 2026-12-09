# Suraksha Saathi

Your Insurance Companion — rural insurance awareness, policy tracking, and claims assistance.

> Display name: **Suraksha Saathi** (two words). Repository folder may still be named BimaMitra.

- **Frontend:** React + Vite + TypeScript (`src/`)
- **Backend:** Node.js + Express + TypeScript + Prisma + PostgreSQL (`server/`)

The homepage supports English/Telugu and optional mic voice help (tap to start). Sign-in uses fixed OTP `123456` in development only. OTP verification runs on the Express API.

## Setup

### 1. Database

Create a PostgreSQL database (Neon works well) and copy the connection string.

```bash
cd server
cp .env.example .env
```

Edit `server/.env`:

- `DATABASE_URL` — Postgres connection string
- `JWT_SECRET` — at least 32 characters
- `OTP_PROVIDER=mock` — development only
- `CORS_ORIGINS=http://localhost:5173`

### 2. API

```bash
cd server
npm install
npx prisma migrate dev --name init
npm run prisma:seed
npm run dev
```

API: `http://localhost:4000`  
Health: `GET /health`

### 3. Frontend

```bash
# from repo root
npm install
npm run dev
```

Vite proxies `/api` to `http://localhost:4000`.

## Demo sign-in

One login on the homepage. Development OTP is always `123456`. Role comes from the backend after OTP.

| Role | Sign in with | Lands on |
| --- | --- | --- |
| Individual | Mobile `9988776655` | `/individual/dashboard` |
| Field worker | Mobile `9876543210` (BM-1001) | `/field-worker/dashboard` |
| Field worker (other) | Mobile `9123456780` (BM-1002) | `/field-worker/dashboard` |
| Admin | Mobile `9000000001` | `/admin/dashboard` |

## Auth API (`/api/v1`)

| Method | Path | Notes |
| --- | --- | --- |
| POST | `/auth/otp/request` | Unified login: `{ mobile }` only (no role). Optional `{ registration }` for new Individual signup |
| POST | `/auth/otp/verify` | Server-side OTP check; JWT role from database |
| POST | `/auth/individual/register` | Complete Individual registration after OTP |
| POST | `/auth/logout` | Revoke JWT |
| GET | `/users/me` | Current user from JWT |

### Assignment APIs

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/individuals/:id/field-worker` | Individual: My Field Worker |
| POST | `/individuals/:id/field-worker/request-assistance` | Request help |
| POST | `/individuals/:id/field-worker/request-reassignment` | Request reassignment |
| GET/POST | `/admin/assignments` | Admin list / assign |
| POST | `/admin/assignments/reassign` | End previous + create new (history kept) |
| GET | `/admin/individuals` | Admin individual search |
| GET | `/admin/individuals/:id/suggested-workers` | Geographical suggestions |
| GET | `/admin/field-workers` | Authorised workers + service areas |
| POST/DELETE | `/admin/service-areas` | Configure worker service areas |

Roles are `INDIVIDUAL`, `FIELD_WORKER`, and `ADMIN`. JWT role always comes from the database. `IndividualFieldWorkerAssignment` is the source of truth for ongoing assignment; `createdByFieldWorkerId` is registration attribution only.
=======
## Auth API (`/api/v1`)

| Method | Path | Notes |
|--------|------|--------|
| POST | `/auth/otp/request` | Start OTP challenge |
| POST | `/auth/otp/verify` | **Server-side OTP check** |
| POST | `/auth/family/register` | After OTP / registration token |
| POST | `/auth/family/login` | Existing family → OTP challenge |
| POST | `/auth/field-worker/login` | Authorised workers only |
| POST | `/auth/logout` | Revoke JWT `jti` |
| GET | `/users/me` | Current user from JWT |

Roles come from the JWT/database. The API never trusts a role sent by the client for authorization.

## Support directory

The directory is maintained in [`server/data/support-directory.json`](./server/data/support-directory.json) and can be loaded into the single PostgreSQL table `support_directory_entries` with `npm run prisma:seed` after applying migrations. It currently contains 64 government scheme entries and 384 NGO records, including 334 additional unique Telangana organizations imported from the supplied directory file. The current VB-G RAM G mission is included with its official portal, and the MGNREGA entry is marked as a predecessor cross-reference. Entries retain service/eligibility, public contacts, registration/location details, source URLs, and verification metadata where available. Categories, activities, and service areas are stored as arrays; the primary category is kept separate. Multiple source addresses are held in `addresses`, with coverage caveats separated into `serviceCoverageNote`. Address, district, state, and PIN code are left null when the source does not provide them; PIN codes are extracted only when explicitly present in an address.

This is a sourced starter directory, not a complete registry of every Indian scheme or NGO. The imported Telangana source marked 286 input records unverified and 54 partially verified; treat those contacts and service details accordingly and confirm them with the organization. Phone numbers, email addresses, eligibility, and service areas can change.

### Seed accounts

- Family: `9988776655`
- Field workers: `BM-1001` / `9876543210`, `BM-1002` / `9123456780`
- Development OTP: `123456` (server-side only; not shown as “demo” in the UI)

## Tests

```bash
cd server
npm test
```

## Production notes

- Set `NODE_ENV=production`
- Do **not** set `OTP_PROVIDER=mock`
- Provide a real OTP provider implementation before go-live
- Keep `JWT_SECRET` out of source control
