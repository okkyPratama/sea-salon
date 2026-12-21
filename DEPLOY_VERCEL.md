# Deploying SEA Salon to Vercel

The whole app runs as one Vercel project:

- **Frontend:** the Vite build in `frontend/dist`, served as static files. Unknown paths such as `/dashboard/...` fall back to `index.html`, so React Router handles them.
- **API:** `api/index.ts` is a Vercel Function that runs the Express app (`backend/src/app.ts`). Every `/api/*` request goes to it, and the `/api` prefix is removed, the same as nginx does in the Docker setup.
- **Database:** PostgreSQL from Neon, added through the Vercel Marketplace.
- **Rate limits (optional):** Upstash Redis from the Vercel Marketplace, so the limits are shared by all function instances.

`vercel.json` holds the build settings and routing, and puts the function in `sin1` (Singapore), close to Jakarta. The Docker setup (`docker-compose.yml`, `nginx.conf`, the Dockerfiles) is unchanged and still works.

## 1. Create the project

1. In Vercel, choose **Add New → Project** and import this repository.
2. Leave **Root Directory** as the repository root and don't change the build settings: `vercel.json` sets them.

## 2. Add the database

1. In the project, open **Storage → Create Database → Neon (Postgres)**.
2. Pick the **Singapore (aws-ap-southeast-1)** region and connect it to the project. Neon adds `DATABASE_URL` (the pooled connection, which the API uses) and related variables to the project.
3. Create the tables and sample data once. Open the Neon SQL editor (from the database page in Vercel) and run the contents of:
   - `backend/src/db/schema.sql`
   - `backend/src/db/seed.sql`

   Or with `psql`: `psql "<DATABASE_URL_UNPOOLED>" -f backend/src/db/schema.sql -f backend/src/db/seed.sql`

## 3. Set environment variables

In **Settings → Environment Variables**:

| Variable | Required | Value |
|---|---|---|
| `JWT_TOKEN` | Yes | A long random secret, e.g. from `openssl rand -base64 32` |
| `SALON_TZ` | No | Defaults to `Asia/Jakarta` |
| `DB_POOL_MAX` | No | Connections per function instance (default `5`) |

## 4. (Optional) Shared rate limits with Upstash Redis

Without Redis, each function instance counts login, register and review attempts in its own memory, so the limits are looser and reset when an instance is recycled.

To share them, open **Storage → Create Database → Upstash (Redis)** and connect it to the project. It adds `KV_REST_API_URL` and `KV_REST_API_TOKEN`, which the API picks up automatically (`UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` also work). If Redis can't be reached, the API falls back to the in-memory limits instead of failing requests.

## 5. Deploy

Deploy (or redeploy after adding the variables). Then check:

- `https://<your-app>.vercel.app/` shows the landing page
- `https://<your-app>.vercel.app/api/branches` returns the branches as JSON

## 6. Change the admin password

`schema.sql` creates the admin account `thomas.n@compfest.id` with the password `Admin123`, which is public in this repo. On a public deployment, change it right away in the Neon SQL editor:

```sql
UPDATE users SET password = crypt('your-new-password', gen_salt('bf', 10))
WHERE email = 'thomas.n@compfest.id';
```

## Notes

- **Bookings stay safe under load.** Double-booking protection uses transaction-level advisory locks (`pg_advisory_xact_lock`) and `SELECT ... FOR UPDATE`, which work through Neon's pooled connection.
- **Client IPs.** On Vercel, the API trusts `X-Forwarded-For`, which Vercel sets to the real client IP. Outside Vercel it only trusts it from a local or private proxy, as before.
- **Other Postgres providers.** Any provider works if it gives a connection string in `DATABASE_URL` or `POSTGRES_URL` and supports the `pgcrypto` extension. Some poolers (for example Supabase's) use certificates that node-postgres rejects with `sslmode=require`; Neon doesn't have this problem.
- **Local development** is unchanged: see "Running Locally" in the README. The repository root is now an npm workspace (for Vercel), so `npm install` in `backend/` or `frontend/` installs into the root `node_modules`.
