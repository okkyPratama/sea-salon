# SEA Salon Reservation System

## Description
SEA Salon Reservation System is a full-stack web application for a multi-branch salon business. Customers browse services, pick a branch and book a time slot; admins manage branches and the services each branch offers. It consists of a React frontend, an Express.js + TypeScript API and a PostgreSQL database, and runs with a single `docker compose up`.

## Features

**Customers**
- Register and log in (the session survives page refreshes until the token expires)
- Landing page with a services carousel, branch locations, contact info and customer reviews
- Book a reservation from the landing page or the dashboard; "Book Now" asks guests to log in and then continues to the booking form
- See their own reservations (with an empty state for new customers)
- Write a review (rating 1–5)

**Admins**
- Services overview: one card per branch with its services, search (branch, location or service), filter by service and pagination
- Add a service to a branch (an existing service name is reused, case-insensitively)
- Add, view, edit and delete branches
  - Editing hours warns about upcoming reservations that would fall outside the new hours, and refuses hours shorter than the branch's longest service
  - A branch with upcoming or ongoing reservations can't be deleted; past reservations are kept in the customers' history as "Deleted branch"

**Booking rules** (enforced by the API, also checked in the forms)
- Times are the salon's local wall-clock time (`SALON_TZ`, default `Asia/Jakarta`)
- Must be in the future and at most one year ahead
- The whole session (start + the branch's duration for that service) must fit inside the branch's opening hours
- No overlapping bookings for the same service at the same branch, and no overlapping bookings for the same customer; concurrent requests are serialized so a slot can't be double-booked

**Security**
- Passwords hashed with bcrypt; JWT authentication (1 hour), re-checked against the database on every request so deleted users and role changes take effect immediately
- Role-based access: admin endpoints return 403 for customers, and the dashboard routes are guarded per role
- Input validation on every endpoint (400/404 instead of 500), JSON error responses
- Per-IP rate limits on login, register and reviews
- Login doesn't reveal whether an email is registered (same message and timing)

## Technologies Used
- Frontend: React 18, TypeScript, Tailwind CSS, Vite, React Router, axios
- Backend: Node.js, Express.js, TypeScript, node-postgres
- Database: PostgreSQL 16
- Authentication: JSON Web Tokens (JWT), bcrypt
- Deployment: Docker Compose, nginx (serves the frontend and proxies `/api` to the backend), or Vercel with Neon Postgres (see [DEPLOY_VERCEL.md](DEPLOY_VERCEL.md))

## Prerequisites
- With Docker (recommended): [Docker](https://docs.docker.com/get-docker/) with Docker Compose
- Without Docker: Node.js 20 LTS, npm, PostgreSQL 12 or higher

## Database Schema

![alt text](https://github.com/okkyPratama/sea-salon/blob/main/erd%20sea_salon.png?raw=true)

The application uses the following database tables:

1. `users`: user accounts (`Customer` or `Admin`); emails are unique case-insensitively
2. `branch`: salon branches with opening and closing time
3. `services`: available services; names are unique case-insensitively
4. `branch_services`: the services each branch offers, with the session duration at that branch
5. `reservations`: customer reservations (`date_time` is local time; `branch_id` is NULL for past reservations of a deleted branch)
6. `review`: customer reviews

`backend/src/db/schema.sql` creates the tables, the admin account and a few base rows. `backend/src/db/seed.sql` adds sample data (13 branches, 9 services and the services offered at each branch) and is safe to run repeatedly.

## API Endpoints

Behind Docker/Vite the API is served under `/api` (e.g. `POST /api/login`). Authenticated requests send `Authorization: Bearer <token>`.

| Method | Path | Access | Description |
|---|---|---|---|
| `POST` | `/register` | Public | Register a customer account |
| `POST` | `/login` | Public | Log in; returns the user and a JWT |
| `GET` | `/services` | Public | List all services |
| `POST` | `/services` | Admin | Create a service |
| `GET` | `/branches` | Public | List all branches |
| `GET` | `/branches/:id` | Public | Get one branch |
| `POST` | `/branches` | Admin | Create a branch |
| `PUT` | `/branches/:id` | Admin | Update a branch; returns `reservations_outside_hours` |
| `DELETE` | `/branches/:id` | Admin | Delete a branch (409 while it has upcoming reservations) |
| `GET` | `/branches-services` | Public | All branches with their services |
| `GET` | `/branch-services/:branchId` | Public | Services offered by one branch |
| `POST` | `/branch-services` | Admin | Add a service to a branch (creates the service if needed) |
| `GET` | `/reservations` | Logged in | The current user's reservations |
| `POST` | `/reservations` | Logged in | Create a reservation (409 on a conflicting slot) |
| `GET` | `/reviews` | Public | List all reviews |
| `POST` | `/reviews` | Public | Create a review |

## Project Structure
```
sea-salon/
├── api/
│   └── index.ts                # Vercel Function that serves the Express app
├── backend/                    # Express.js + TypeScript REST API
│   ├── src/
│   │   ├── app.ts              # Routes, validation and business rules
│   │   ├── server.ts           # Starts the app as a server (Docker, local)
│   │   ├── config.ts           # Environment settings (JWT, salon time zone)
│   │   ├── db.ts               # PostgreSQL connection pool
│   │   ├── middleware/auth.ts  # JWT authentication and role checks
│   │   ├── middleware/rateLimit.ts  # Per-IP rate limits (memory or Redis)
│   │   └── db/
│   │       ├── schema.sql      # Tables, indexes, admin account
│   │       └── seed.sql        # Sample branches and services
│   └── Dockerfile
├── frontend/                   # React + Vite + Tailwind CSS
│   ├── src/
│   │   ├── LandingPage.tsx
│   │   ├── components/         # Landing page sections, forms
│   │   ├── components/dashboard/  # Customer and admin dashboard
│   │   ├── context/            # Auth state (login, token, logout)
│   │   └── utils/              # API URL, booking checks, helpers
│   ├── public/images/          # Static images (see CREDITS.txt)
│   ├── nginx.conf              # nginx config used in the Docker image
│   └── Dockerfile
├── docker-compose.yml          # Runs db + backend + frontend together
├── vercel.json                 # Vercel build settings and routing
├── package.json                # npm workspaces (frontend, backend) for Vercel
├── DEPLOY_VERCEL.md            # How to deploy to Vercel
└── .env.example
```

## Running with Docker (recommended)

1. Clone the repository:
```
git clone https://github.com/okkyPratama/sea-salon.git
cd sea-salon
```

2. Create the environment file and set `JWT_TOKEN` to a long random secret (e.g. `openssl rand -hex 32`):
```
cp .env.example .env
```

3. Build and start all services:
```
docker compose up -d --build
```

4. Open http://localhost:8080

Docker Compose starts three containers:
- `db`: PostgreSQL 16. On first start it is initialized automatically from `schema.sql` and `seed.sql`. It is reachable from the host at `localhost:5433` (e.g. for DBeaver), using the credentials in `.env`.
- `backend`: Express API on port 5000 inside the Docker network.
- `frontend`: nginx serving the built React app. It proxies `/api/*` requests to the backend.

Default admin account (from the seed data): `thomas.n@compfest.id` / `Admin123`

Useful commands:
```
docker compose logs -f backend   # follow backend logs
docker compose down              # stop containers
docker compose down -v           # stop and delete the database volume (re-runs schema.sql and seed.sql next start)
docker compose exec -T db psql -U postgres -d sea_salon < backend/src/db/seed.sql   # (re)apply sample data to an existing database; safe to repeat
```

### Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `JWT_TOKEN` | (required) | Secret used to sign login tokens. The backend refuses to start without it. |
| `DB_USER`, `DB_PASSWORD`, `DB_NAME` | `postgres`, `admin`, `sea_salon` | Database credentials |
| `DB_HOST_PORT` | `5433` | Host port for the database (bound to 127.0.0.1) |
| `FRONTEND_PORT` | `8080` | Host port for the app |
| `SALON_TZ` | `Asia/Jakarta` | Time zone of the salons. "Now" (no bookings in the past, "upcoming" reservations) is computed in this zone. |
| `RATE_LIMIT_SCALE` | `1` | Multiplies the per-IP rate limits (login 20 / 15 min, register 10 / hour, reviews 10 / hour). Raise it only for automated tests. |
| `CORS_ORIGIN` | (unset) | Comma-separated origins allowed to call the API cross-origin. Not needed when the frontend uses `/api` (the default). |

### Upgrading an existing database

`schema.sql` only runs on an empty database. If your database was created with an older version, apply the newer constraints once:
```
docker compose exec -T db psql -U postgres -d sea_salon -c "ALTER TABLE users DROP CONSTRAINT IF EXISTS users_email_key; CREATE UNIQUE INDEX IF NOT EXISTS users_email_unique ON users (LOWER(email));"
```
Or recreate it from scratch with `docker compose down -v` (this deletes all data).

## Deploying to Vercel

The frontend, the API and a Neon Postgres database can all run on Vercel. See [DEPLOY_VERCEL.md](DEPLOY_VERCEL.md) for the steps.

## Running Locally (without Docker)

1. Create a PostgreSQL database named `sea_salon` and run `backend/src/db/schema.sql`, then `backend/src/db/seed.sql`, against it.

2. Create `backend/.env`:
```
DB_USER=postgres
DB_HOST=localhost
DB_PASSWORD=admin
DB_PORT=5432
DB_NAME=sea_salon
PORT=5000
JWT_TOKEN=your-long-random-secret
SALON_TZ=Asia/Jakarta
```

3. Start the backend:
```
cd backend
npm install
npm run dev
```

4. In another terminal, start the frontend:
```
cd frontend
npm install
npm run dev
```

The Vite dev server proxies `/api/*` to `http://localhost:5000`. To point the frontend at a different API, set `VITE_API_URL` when building the frontend.

## Credits
Service photos come from Openverse (CC0 and CC BY 2.0). Authors and licenses are listed in [`frontend/public/images/CREDITS.txt`](frontend/public/images/CREDITS.txt).

## Contact
Okky Pratama - okkypratama.dev@gmail.com
