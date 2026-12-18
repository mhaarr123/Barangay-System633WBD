# Deployment preparation

This repository is prepared for **two Vercel projects** from the same Git repository:

- `backend/` is an Express API exported from `server.js` and runs as a Vercel Function.
- `frontend/` is a Vite single-page app. Its `vercel.json` sends direct visits to nested routes to `index.html`.
- Supabase PostgreSQL hosts the production data. The local MySQL database remains available for development.

The code is prepared, but no Supabase project, data transfer, or Vercel deployment has been performed yet.

## 1. Prepare Supabase

Create a new, empty Supabase project. Keep both database URLs private:

- Use the **transaction pooler** URL (port 6543) as the backend's `DATABASE_URL`. It is intended for serverless requests.
- Use the **direct connection** URL for `SUPABASE_MIGRATION_URL` on the local machine. If the direct IPv6 address is unavailable, use the session pooler URL (port 5432) for this one-time transfer.

The migration command creates the PostgreSQL schema and transfers all application tables, preserving IDs and checking row counts in a transaction. It refuses to copy into nonempty target tables. Set `SUPABASE_MIGRATION_URL` in ignored `backend/.env` locally, then run:

```powershell
cd backend
npm ci
npm run db:to-supabase
npm run db:to-supabase -- --apply
```

The first command is a dry run. The second changes the target Supabase database. The schema is also available as `backend/db/postgres/schema.sql`. Keep a fresh encrypted MySQL backup until the hosted application has been verified. MySQL `.sql.enc` backups are not PostgreSQL restore files.

## 2. Deploy the backend project

Import the repository into Vercel and set its **Root Directory** to `backend`. Vercel detects the default-exported Express app in `server.js`; no custom build command is required. Set these backend environment variables in Vercel:

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | Supabase transaction pooler URL, server-side only |
| `BACKUP_ENCRYPTION_KEY` | A separate high-entropy secret for encrypted record backups. Keep a secure copy for recovery. |
| `JWT_SECRET` | A private random secret of at least 32 characters |
| `FRONTEND_ORIGIN` | Exact HTTPS URL of the frontend project; comma-separate any additional approved preview origins |
| `EMAIL_USER`, `EMAIL_PASS` | Gmail SMTP account and a newly rotated app password, if email reset is required |
| `OPENWEATHER_API_KEY` | Optional; weather falls back to Open-Meteo |

Do not set `DB_HOST`, `DB_USER`, or local MySQL backup variables in the Vercel project. Confirm `https://YOUR-API-DOMAIN/api/health` returns `{"status":"ok","database":"connected"}`.

The previously exposed Gmail app password must be rotated before production use. Do not copy it from local `.env` into Vercel.

## 3. Deploy the frontend project

Import the same repository a second time, with **Root Directory** set to `frontend`. Use the Vite preset, build command `npm run build`, and output directory `dist`. Set:

| Variable | Value |
| --- | --- |
| `VITE_API_BASE_URL` | Exact HTTPS origin of the deployed API, without a trailing slash |

Rebuild after changing `VITE_` values; they are compiled into the static bundle. Set the final frontend URL in the backend's `FRONTEND_ORIGIN` and redeploy the backend if that value changes.

## 4. Verify the preview deployment

Open a nested frontend route directly, sign in as a resident and an admin, load the dashboard and incidents, create a test account only if it can be safely removed, and verify password reset email. Super Admins can download and restore encrypted PostgreSQL records under Backup and Restore. The 4 MB archive limit applies to both operations. Use Supabase for larger backups or schema recovery. Restore replaces application records in a transaction and clears password reset codes. Use the same schema and encryption key. Local MySQL archives are incompatible.

The built-in rate limiter stores counters in each function instance. It is a local safeguard, not a shared production-wide limit. Configure Vercel Firewall or a shared rate-limit store before public launch.

Official references: [Vercel Express deployment](https://vercel.com/docs/frameworks/backend/express), [Vercel Vite SPA rewrites](https://vercel.com/docs/frameworks/frontend/vite), [Vercel monorepos](https://vercel.com/docs/monorepos), [Supabase connection modes](https://supabase.com/docs/guides/database/connecting-to-postgres).
