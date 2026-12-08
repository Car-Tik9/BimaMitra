# BimaMitra

Rural insurance awareness, policy tracking, and claims assistance.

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
