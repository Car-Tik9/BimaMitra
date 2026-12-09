# Running BimaMitra on Windows

This was written from the project's own setup steps. It has not been run on a Windows machine yet, so tell us if a step needs fixing. Cursor, VS Code or any editor works. The editor makes no difference to running the app.

## 1. Install once

| Tool | Version | Notes |
| --- | --- | --- |
| Node.js | 22 LTS | https://nodejs.org. Tick the option that adds it to PATH. |
| Git | latest | https://git-scm.com |
| A PostgreSQL database | 15 or newer | Pick one of the three options in step 3. |

Check in PowerShell: `node -v` (v22.x) and `git --version`.

## 2. Get the code

```powershell
git clone https://github.com/Car-Tik9/BimaMitra.git
cd BimaMitra
git checkout feature/ai-policy-assist
```

If the branch is not on GitHub yet, get the patch file from Chandan and run:

```powershell
git am ai-policy-assist.patch
```

Run this once, before cloning, if Git changes line endings and files look modified:

```powershell
git config --global core.autocrlf false
```

## 3. Set up the database

Choose one.

**A. Neon (easiest, free, needs internet).** Create a project at https://neon.tech, create a database named `bimamitra`, and copy its connection string.

**B. PostgreSQL installed on Windows.** Install PostgreSQL 17 from https://www.postgresql.org/download/windows/. Create a database:

```powershell
psql -U postgres -c "CREATE DATABASE bimamitra;"
```

The connection string is `postgresql://postgres:YOUR_PASSWORD@localhost:5432/bimamitra`.

**C. Docker Desktop.**

```powershell
docker run --name bimamitra-db -e POSTGRES_PASSWORD=bimamitra -e POSTGRES_DB=bimamitra -p 5432:5432 -d postgres:17
```

The connection string is `postgresql://postgres:bimamitra@localhost:5432/bimamitra`.

## 3b. Configure the server

```powershell
cd server
copy .env.example .env
notepad .env
```

Set these lines and leave the rest as they are:

```
DATABASE_URL=<your connection string>
JWT_SECRET=<any text of 32 or more characters>
OTP_PROVIDER=mock
STORAGE_DRIVER=local
CORS_ORIGINS=http://localhost:5173
```

For Neon, keep `?sslmode=require` at the end of the connection string. For options B and C, remove it.

## 4. Start the backend

Still in the `server` folder:

```powershell
npm install
npx prisma migrate dev --name init
npm run prisma:seed
npm run dev
```

Wait for `BimaMitra API listening on http://localhost:4000`. Leave this window open.

## 5. Start the website

Open a second PowerShell window in the project root (the folder that holds `package.json`, not `server`):

```powershell
npm install
npm run dev
```

Open http://localhost:5173.

## 6. Sign in

The one-time code is always `123456`.

| Role | Sign in with |
| --- | --- |
| Family | Mobile `9988776655` |
| Field worker | Worker ID `BM-1001`, or mobile `9876543210` |

## Using the AI features

- **Scan policy to auto-fill** and **Ask about this policy** need no API key. They run in the browser.
- The first scan and the first policy question download small models (about 30 MB in total). This needs internet once, and then they are cached.
- If the model download is blocked by a company network, scanning and the keyword answers still work. Only the search for passages in the policy needs the download.

## Common problems

| Problem | Fix |
| --- | --- |
| `npm` or `node` is not recognised | Close and reopen PowerShell after installing Node. |
| `running scripts is disabled on this system` | Run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once, then try again. |
| Port 4000 or 5173 already in use | Close the other program, or run `netstat -ano` to find the program using the port and stop it in Task Manager. |
| `Can't reach database server` | Check `DATABASE_URL`, and that PostgreSQL or Docker is running. |
| `npm install` is very slow | Exclude the project folder from Windows Defender real-time scanning. |
| Login says the code is wrong | The code is `123456`. Check `OTP_PROVIDER=mock` in `server/.env`. |

## Stopping

Press `Ctrl+C` in each PowerShell window.
