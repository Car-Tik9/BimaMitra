# BimaMitra

Rural insurance awareness, policy tracking, and claims assistance.

- **Frontend:** React + Vite + TypeScript (`src/`)
- **Backend:** Node.js + Express + TypeScript + Prisma + PostgreSQL (`server/`)

The homepage supports English/Telugu and optional mic voice help. In development, sign-in uses fixed OTP `123456` (checked on the API).

## Prerequisites

- Node.js 22 LTS or newer
- Git
- Access to the shared Neon Postgres database (ask the project owner for Neon login and the `DATABASE_URL` **privately** — never commit passwords)

## First-time setup (after `git pull` / clone)

### 1. Backend env file

```bash
cd server
cp .env.example .env
```

On Windows PowerShell:

```powershell
cd server
copy .env.example .env
```

Edit `server/.env` and set at least:

```
DATABASE_URL=<Neon connection string from the project owner>
JWT_SECRET=<any text of 32 or more characters>
OTP_PROVIDER=mock
STORAGE_DRIVER=local
LOCAL_STORAGE_DIR=storage
CORS_ORIGINS=http://localhost:5173
```

How to get `DATABASE_URL` from Neon:

1. Sign in at https://console.neon.tech (use credentials shared privately by the owner).
2. Open the BimaMitra project.
3. Copy the connection string (keep `?sslmode=require` for Neon).
4. Paste it into `DATABASE_URL` in `server/.env`.

**Do not commit `server/.env`.** It is gitignored. Only `server/.env.example` belongs in the repo.

### 2. Install and start the API

```bash
cd server
npm install
npx prisma migrate deploy
npm run prisma:seed
npm run dev
```

- API: http://localhost:4000  
- Health: http://localhost:4000/health  

Leave this terminal open.

### 3. Install and start the frontend

Open a second terminal at the **repo root** (not `server/`):

```bash
npm install
npm run dev
```

- App: http://localhost:5173  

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

## Where files are stored

With `STORAGE_DRIVER=local` (default in development), uploaded policy/claim files are saved under:

`server/storage/`

## Tests

```bash
cd server
npm test
```

## Production notes

- Set `NODE_ENV=production`
- Do **not** set `OTP_PROVIDER=mock`
- Use a real OTP provider before go-live
- Prefer `STORAGE_DRIVER=r2` with Cloudflare R2 credentials
- Keep `JWT_SECRET`, Neon passwords, and `DATABASE_URL` out of git
