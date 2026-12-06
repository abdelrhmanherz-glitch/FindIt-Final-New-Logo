# FindIt Community Edition — AI + Admin + Feedback + Support

A university lost-and-found web app. Live at https://findit-vlhu.onrender.com (Render, deploying from this repo's `main`, root directory `FindIt-Community-Edition`).

## Run locally (Windows PowerShell)

1. Open the INNER `FindIt-Community-Edition` folder (where `package.json` lives).
2. `npm.cmd start`
3. Open `http://localhost:3000`  (admin: `http://localhost:3000/admin.html`)

If port 3000 is busy: `$env:PORT=3001; npm.cmd start` and use localhost:3001.

## Environment variables (Render / production)

| Variable | Required | Purpose |
| --- | --- | --- |
| `SUPABASE_URL` / `SUPABASE_KEY` | for persistent data | store is kept in Supabase (`findit_store` table); without these the app falls back to a local `data/db.json` file |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | yes, on Render | the single admin account is created/updated from these on every start |
| `BREVO_API_KEY` / `MAIL_FROM` | for email codes | verification and password-reset codes (Brevo API, not SMTP) |
| `GEMINI_API_KEY` | for the AI assistant | Ask FindIt chat + search translation (free tier; retries then a friendly busy message) |
| `GEMINI_MODEL` / `GEMINI_FALLBACK_MODEL` | optional | defaults are built in |
| `SESSION_SECRET` | optional | session signing secret; a stable one is derived from other env vars if unset |
| `PORT` | set by Render | listen port |

No secrets are stored in this repository; everything sensitive lives in Render environment variables.

## Data persistence

`server/store.js` keeps `data/db.json` as a local cache only. When `SUPABASE_URL`/`SUPABASE_KEY` are set, `server/start.js` loads the store from Supabase on boot (seeding it if empty) and every save is pushed back to Supabase, so accounts, reports, reviews and tickets survive restarts and redeploys. `data/db.json` is gitignored.

## Health check

`GET /api/health` returns `{ ok, storage: "supabase" | "local-file", time }` — use it to confirm a deploy is up and which storage is active.

## Accounts and security

- Login types: Admin (only the env-configured admin), Student (9-digit student number starting with 2, one account per number), Guest (phone required). New accounts verify their email with a code.
- Passwords: scrypt-hashed; new passwords must be 8+ characters with a letter and a number.
- Login protection: per-IP and per-account throttling; after 3 wrong attempts a reset code is emailed.
- Sessions: signed 24-hour tokens; security headers (CSP frame-ancestors, nosniff, frame/referrer policies) on every response.
- Public `/api/stats` shows anonymized activity only ("A member"); full activity is admin-only. Found-item contact details are hidden until the finder accepts an ownership proof.

## Tests

`npm.cmd test` (or `npm test`) — node:test suites in `tests/`: matching (incl. Arabic), registration validation, login, permissions, reports, reviews, support tickets, public stats privacy, error handling. API tests boot the real server on a temporary port with throwaway data and restore any local `data/db.json` afterwards.

## Back up local data

```powershell
node server/backup-data.js
```

A timestamped copy is created under `backups/`. Keep it private; never commit it.

## What's included

- Lost/found reports with photos, contact info and ownership proofs for found items.
- Multilingual search (Arabic/Turkish/English dictionary + AI translation fallback) and match scoring that understands Arabic and Turkish text.
- Floating Ask FindIt assistant (draggable), powered by Gemini when `GEMINI_API_KEY` is set.
- Community feedback with moderation, support tickets with admin replies, admin console at `/admin.html`.
- Demo seed content is fictional and labeled as such.
