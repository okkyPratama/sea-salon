import { JWT_SECRET, JWT_EXPIRES_IN, SALON_TZ } from "./config";
import express, { NextFunction, Request, Response } from "express";
import cors from 'cors';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { pool } from "./db";
import { authenticateToken, requireRole, AuthenticatedRequest } from "./middleware/auth";

const app = express();
app.disable('x-powered-by');
// Behind nginx (Docker) or the Vite dev proxy: take the client IP from
// X-Forwarded-For when the request comes from a local/private proxy.
app.set('trust proxy', 'loopback, uniquelocal');
// The frontend calls the API through the same origin (/api), so cross-origin
// requests are disabled unless CORS_ORIGIN lists the allowed origins.
app.use(cors({ origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',').map((o) => o.trim()) : false }));
app.use(express.json());

// ---------- Helpers ----------

const MAX_INT = 2147483647;

// Positive int4 id from a route param or JSON value; null when invalid.
const parseId = (value: unknown): number | null => {
    const text = typeof value === 'number' ? String(value) : typeof value === 'string' ? value.trim() : '';
    if (!/^\d{1,10}$/.test(text)) return null;
    const id = Number(text);
    return id >= 1 && id <= MAX_INT ? id : null;
};

// Trimmed string, or '' when the value isn't a string.
const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

// "HH:MM" or "HH:MM:SS" (00:00-23:59:59). Used for opening hours and durations.
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;

// "HH:MM[:SS]" -> seconds since midnight
const toSeconds = (time: string): number => {
    const [h, m, s = 0] = time.split(':').map(Number);
    return h * 3600 + m * 60 + s;
};

// seconds -> "HH:MM" (or "HH:MM:SS" when there are seconds)
const formatSeconds = (total: number): string => {
    const pad = (n: number) => String(n).padStart(2, '0');
    const hhmm = `${pad(Math.floor(total / 3600))}:${pad(Math.floor(total / 60) % 60)}`;
    return total % 60 ? `${hhmm}:${pad(total % 60)}` : hhmm;
};

// A service duration: valid time of at least one minute.
const isValidDuration = (value: unknown): value is string =>
    typeof value === 'string' && TIME_RE.test(value) && toSeconds(value) >= 60;

// Accepts the value of an <input type="datetime-local">: "YYYY-MM-DDTHH:MM[:SS]".
// No time zone offset is allowed, because the value is the salon's local time.
const DATE_TIME_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/;

const parseLocalDateTime = (value: unknown) => {
    if (typeof value !== 'string') return null;
    const match = DATE_TIME_RE.exec(value);
    if (!match) return null;
    const [, y, mo, d, h, mi, s = '00'] = match;
    const check = new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi, +s));
    const isRealDate =
        check.getUTCFullYear() === +y && check.getUTCMonth() === +mo - 1 && check.getUTCDate() === +d &&
        check.getUTCHours() === +h && check.getUTCMinutes() === +mi && check.getUTCSeconds() === +s;
    if (!isRealDate) return null;
    return {
        timestamp: `${y}-${mo}-${d} ${h}:${mi}:${s}`,
        secondsOfDay: +h * 3600 + +mi * 60 + +s,
    };
};

// Current wall-clock time at the salon, as a SQL expression ($n = SALON_TZ).
const salonNow = (param: string) => `(now() AT TIME ZONE ${param})`;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Digits with optional spaces, dashes, parentheses and a leading "+", e.g.
// "+62 812-3456-7890" or "(021) 555-1234". At least 6 digits; at most 20
// characters in total because reservations.phone_number is varchar(20).
const PHONE_RE = /^\+?[0-9\s\-()]+$/;
const PHONE_ERROR = 'Phone number must have at least 6 digits and at most 20 characters (digits, spaces, dashes, parentheses and a leading +)';
const isValidPhone = (value: string) =>
    value.length <= 20 && PHONE_RE.test(value) && (value.match(/\d/g)?.length ?? 0) >= 6;

// Minimal in-memory, per-IP fixed-window rate limiter (single backend instance).
const rateLimit = (max: number, windowMs: number) => {
    const hits = new Map<string, { count: number; resetAt: number }>();
    return (req: Request, res: Response, next: NextFunction) => {
        const now = Date.now();
        const key = req.ip ?? 'unknown';
        let entry = hits.get(key);
        if (!entry || entry.resetAt <= now) {
            entry = { count: 0, resetAt: now + windowMs };
            hits.set(key, entry);
        }
        entry.count += 1;
        if (hits.size > 10_000) {
            for (const [k, v] of hits) if (v.resetAt <= now) hits.delete(k);
        }
        if (entry.count > max) {
            res.set('Retry-After', String(Math.ceil((entry.resetAt - now) / 1000)));
            return res.status(429).json({ error: 'Too many requests. Please try again later.' });
        }
        next();
    };
};

const MINUTE = 60 * 1000;
// Multiplies every limit; raise it for automated tests that share one IP.
const RATE_LIMIT_SCALE = Math.max(1, Number(process.env.RATE_LIMIT_SCALE) || 1);
const loginLimiter = rateLimit(20 * RATE_LIMIT_SCALE, 15 * MINUTE);
const registerLimiter = rateLimit(10 * RATE_LIMIT_SCALE, 60 * MINUTE);
const reviewLimiter = rateLimit(10 * RATE_LIMIT_SCALE, 60 * MINUTE);

const isUniqueViolation = (error: unknown) => (error as { code?: string })?.code === '23505';

// ---------- Review endpoints ----------
app.post('/reviews', reviewLimiter, async (req, res) => {
    const customer_name = text(req.body?.customer_name);
    const comment = text(req.body?.comment);
    const rating = req.body?.rating;
    if (!customer_name || customer_name.length > 100) {
        return res.status(400).json({ error: 'Name is required (max 100 characters)' });
    }
    if (!comment || comment.length > 255) {
        return res.status(400).json({ error: 'Comment is required (max 255 characters)' });
    }
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        return res.status(400).json({ error: 'Rating must be a whole number from 1 to 5' });
    }
    try {
        const result = await pool.query(
            'INSERT INTO review (customer_name, rating, comment) VALUES ($1, $2, $3) RETURNING *',
            [customer_name, rating, comment]
        );
        res.status(201).json(result.rows[0]);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'An error occurred while creating reviews' });
    }
});

app.get('/reviews', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM review ORDER BY id');
        res.json(result.rows);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'An error occurred while fetching reviews' });
    }
});

// ---------- Reservation endpoints ----------
app.post('/reservations', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) {
        return res.status(401).json({ error: 'User not authenticated' });
    }
    const user_id = req.user.userId;
    const name = text(req.body?.name);
    const phone_number = text(req.body?.phone_number);
    const service = text(req.body?.service);
    const branch_id = parseId(req.body?.branch_id);

    if (!name || !phone_number || !service || branch_id === null) {
        return res.status(400).json({ error: 'name, phone_number, service, branch_id and date_time are required' });
    }
    if (name.length > 100) {
        return res.status(400).json({ error: 'Name must be at most 100 characters' });
    }
    if (!isValidPhone(phone_number)) {
        return res.status(400).json({ error: PHONE_ERROR });
    }
    if (service.length > 50) {
        return res.status(400).json({ error: 'Selected service is not offered at this branch' });
    }
    const start = parseLocalDateTime(req.body?.date_time);
    if (!start) {
        return res.status(400).json({ error: 'date_time must be a local date and time in the format YYYY-MM-DDTHH:MM' });
    }

    let client;
    try {
        client = await pool.connect();
        // Serialize reservation inserts (and branch deletes) so two concurrent
        // requests can't both pass the checks below and book the same slot.
        await client.query('BEGIN');
        await client.query("SELECT pg_advisory_xact_lock(hashtext('reservations'))");

        const timing = await client.query(
            `SELECT $1::timestamp > ${salonNow('$2')} AS is_future,
                    $1::timestamp <= ${salonNow('$2')} + interval '1 year' AS within_year`,
            [start.timestamp, SALON_TZ]
        );
        if (!timing.rows[0].is_future) {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: 'Please choose a date and time in the future' });
        }
        if (!timing.rows[0].within_year) {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: 'Reservations can be made at most one year in advance' });
        }

        const branchResult = await client.query(
            'SELECT opening_time, closing_time FROM branch WHERE id = $1',
            [branch_id]
        );
        if (branchResult.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: 'Invalid branch' });
        }
        const { opening_time, closing_time } = branchResult.rows[0];

        const serviceResult = await client.query(
            `SELECT s.name, bs.duration_per_session
             FROM branch_services bs
             JOIN services s ON s.id = bs.service_id
             WHERE bs.branch_id = $1 AND LOWER(s.name) = LOWER($2)
             LIMIT 1`,
            [branch_id, service]
        );
        if (serviceResult.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: 'Selected service is not offered at this branch' });
        }
        const { name: serviceName, duration_per_session } = serviceResult.rows[0];

        // The whole session (start + duration) must fit inside opening hours.
        const duration = toSeconds(duration_per_session);
        const startSeconds = start.secondsOfDay;
        const endSeconds = startSeconds + duration;
        if (duration <= 0 || startSeconds < toSeconds(opening_time) || endSeconds > toSeconds(closing_time)) {
            await client.query('ROLLBACK');
            return res.status(400).json({
                error: `The session (${formatSeconds(startSeconds)}-${formatSeconds(endSeconds)}) must be within opening hours ` +
                    `${opening_time.slice(0, 5)}-${closing_time.slice(0, 5)}`
            });
        }

        // A slot conflicts when the time ranges overlap and either
        // - the same service is already booked at the same branch, or
        // - this user already has another reservation at that time.
        // LEFT JOINs: a reservation whose service/branch link no longer exists still
        // blocks its time, using the service's default duration (or 1 hour).
        const conflict = await client.query(
            `SELECT r.user_id = $5 AS same_user
             FROM reservations r
             LEFT JOIN services s ON LOWER(s.name) = LOWER(r.service)
             LEFT JOIN branch_services bs ON bs.service_id = s.id AND bs.branch_id = r.branch_id
             WHERE ((r.branch_id = $1 AND LOWER(r.service) = LOWER($2)) OR r.user_id = $5)
               AND r.date_time < $3::timestamp + $4::interval
               AND r.date_time + COALESCE(bs.duration_per_session, s.duration_per_session, '01:00'::time) > $3::timestamp
             ORDER BY same_user DESC
             LIMIT 1`,
            [branch_id, serviceName, start.timestamp, duration_per_session, user_id]
        );
        if (conflict.rows.length > 0) {
            await client.query('ROLLBACK');
            return res.status(409).json({
                error: conflict.rows[0].same_user
                    ? 'You already have another reservation at this time'
                    : 'This time slot is already booked. Please choose another time.'
            });
        }

        const result = await client.query(
            'INSERT INTO reservations (user_id, name, phone_number, service, date_time, branch_id) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
            [user_id, name, phone_number, serviceName, start.timestamp, branch_id]
        );
        await client.query('COMMIT');
        res.status(201).json(result.rows[0]);
    } catch (error) {
        await client?.query('ROLLBACK').catch(() => undefined);
        console.error(error);
        res.status(500).json({ error: 'An error occurred while creating the reservation' });
    } finally {
        client?.release();
    }
});

app.get('/reservations', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
    try {
        if (!req.user) {
            return res.status(401).json({ error: 'User not authenticated' });
        }

        const user_id = req.user.userId;
        const result = await pool.query(
            // LEFT JOIN: past reservations of a deleted branch are kept with branch_id = NULL.
            `SELECT r.*, COALESCE(b.branch_name, 'Deleted branch') AS branch_name
             FROM reservations r LEFT JOIN branch b ON r.branch_id = b.id
             WHERE r.user_id = $1 ORDER BY r.date_time DESC`,
            [user_id]
        );
        res.json(result.rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'An error occurred while fetching reservations' });
    }
});

// ---------- Services endpoints ----------
app.get('/services', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM services ORDER BY id');
        res.json(result.rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'An error occurred while fetching services' });
    }
});

const SERVICE_NAME_ERROR = 'Service name is required (max 50 characters)';
const DURATION_ERROR = 'Duration must be a time between 00:01 and 23:59 (HH:MM)';

app.post('/services', authenticateToken, requireRole('Admin'), async (req, res) => {
    const name = text(req.body?.name);
    const duration_per_session = req.body?.duration_per_session;
    if (!name || name.length > 50) {
        return res.status(400).json({ error: SERVICE_NAME_ERROR });
    }
    if (!isValidDuration(duration_per_session)) {
        return res.status(400).json({ error: DURATION_ERROR });
    }
    let client;
    try {
        client = await pool.connect();
        await client.query('BEGIN');
        // Same lock as POST /branch-services, which can also create services.
        await client.query("SELECT pg_advisory_xact_lock(hashtext('services'))");
        const existing = await client.query('SELECT id FROM services WHERE LOWER(name) = LOWER($1)', [name]);
        if (existing.rows.length > 0) {
            await client.query('ROLLBACK');
            return res.status(409).json({ error: 'A service with this name already exists' });
        }
        const result = await client.query(
            'INSERT INTO services (name, duration_per_session) VALUES ($1, $2) RETURNING *',
            [name, duration_per_session]
        );
        await client.query('COMMIT');
        res.status(201).json(result.rows[0]);
    } catch (error) {
        await client?.query('ROLLBACK').catch(() => undefined);
        if (isUniqueViolation(error)) {
            return res.status(409).json({ error: 'A service with this name already exists' });
        }
        console.error(error);
        res.status(500).json({ error: 'An error occurred while creating the service' });
    } finally {
        client?.release();
    }
});

// ---------- Branch endpoints ----------
app.get('/branches', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM branch ORDER BY id');
        res.json(result.rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'An error occurred while fetching branches' });
    }
});

app.get('/branches/:id', async (req, res) => {
    const id = parseId(req.params.id);
    if (id === null) {
        return res.status(400).json({ error: 'Invalid branch id' });
    }
    try {
        const result = await pool.query('SELECT * FROM branch WHERE id = $1', [id]);
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Branch not found' });
        }
        res.json(result.rows[0]);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'An error occurred while fetching the branch' });
    }
});

// Validates the body of POST/PUT /branches.
const parseBranchInput = (body: Record<string, unknown>) => {
    const branch_name = text(body.branch_name);
    const branch_location = text(body.branch_location);
    const { opening_time, closing_time } = body;
    if (!branch_name || !branch_location) {
        return { error: 'Branch name and location are required' };
    }
    if (branch_name.length > 100 || branch_location.length > 100) {
        return { error: 'Branch name and location must be at most 100 characters' };
    }
    if (typeof opening_time !== 'string' || typeof closing_time !== 'string' ||
        !TIME_RE.test(opening_time) || !TIME_RE.test(closing_time)) {
        return { error: 'Opening and closing time must be valid times (HH:MM)' };
    }
    if (toSeconds(opening_time) >= toSeconds(closing_time)) {
        return { error: 'Closing time must be later than opening time' };
    }
    return { values: [branch_name, branch_location, opening_time, closing_time] as const };
};

app.post('/branches', authenticateToken, requireRole('Admin'), async (req: AuthenticatedRequest, res: Response) => {
    const input = parseBranchInput(req.body ?? {});
    if (input.error || !input.values) {
        return res.status(400).json({ error: input.error });
    }
    try {
        const result = await pool.query(
            'INSERT INTO branch (branch_name, branch_location, opening_time, closing_time) VALUES ($1, $2, $3, $4) RETURNING *',
            [...input.values]
        );
        res.status(201).json(result.rows[0]);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'An error occurred while creating the branch' });
    }
});

app.put('/branches/:id', authenticateToken, requireRole('Admin'), async (req: AuthenticatedRequest, res: Response) => {
    const id = parseId(req.params.id);
    if (id === null) {
        return res.status(400).json({ error: 'Invalid branch id' });
    }
    const input = parseBranchInput(req.body ?? {});
    if (input.error || !input.values) {
        return res.status(400).json({ error: input.error });
    }
    const [, , opening_time, closing_time] = input.values;
    let client;
    try {
        client = await pool.connect();
        await client.query('BEGIN');
        const branch = await client.query('SELECT id FROM branch WHERE id = $1 FOR UPDATE', [id]);
        if (branch.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ error: 'Branch not found' });
        }

        // Every service of the branch must still fit inside the new opening hours,
        // otherwise it could never be booked.
        const span = toSeconds(closing_time) - toSeconds(opening_time);
        const longest = await client.query(
            `SELECT s.name, bs.duration_per_session
             FROM branch_services bs JOIN services s ON s.id = bs.service_id
             WHERE bs.branch_id = $1 ORDER BY bs.duration_per_session DESC LIMIT 1`,
            [id]
        );
        if (longest.rows.length > 0 && toSeconds(longest.rows[0].duration_per_session) > span) {
            await client.query('ROLLBACK');
            const { name, duration_per_session } = longest.rows[0];
            return res.status(400).json({
                error: `"${name}" takes ${formatSeconds(toSeconds(duration_per_session))}, ` +
                    `which is longer than the new opening hours (${formatSeconds(span)})`
            });
        }

        const result = await client.query(
            `UPDATE branch
             SET branch_name = $1, branch_location = $2, opening_time = $3, closing_time = $4
             WHERE id = $5
             RETURNING *`,
            [...input.values, id]
        );
        // Upcoming reservations that now start before opening or end after closing.
        // They are kept as-is; the admin is told so they can follow up.
        const affected = await client.query(
            `SELECT COUNT(*)::int AS count
             FROM reservations r
             LEFT JOIN services s ON LOWER(s.name) = LOWER(r.service)
             LEFT JOIN branch_services bs ON bs.service_id = s.id AND bs.branch_id = r.branch_id
             WHERE r.branch_id = $1 AND r.date_time >= ${salonNow('$4')}
               AND (r.date_time::time < $2::time
                    OR EXTRACT(EPOCH FROM r.date_time::time)
                       + EXTRACT(EPOCH FROM COALESCE(bs.duration_per_session, s.duration_per_session, '00:00'::time))
                       > EXTRACT(EPOCH FROM $3::time))`,
            [id, opening_time, closing_time, SALON_TZ]
        );
        await client.query('COMMIT');
        res.json({ ...result.rows[0], reservations_outside_hours: affected.rows[0].count });
    } catch (error) {
        await client?.query('ROLLBACK').catch(() => undefined);
        console.error(error);
        res.status(500).json({ error: 'An error occurred while updating the branch' });
    } finally {
        client?.release();
    }
});

// Deletes a branch and the services it offers.
// - Refused (409) while the branch still has upcoming reservations.
// - Past reservations are kept for the customers' history, detached from the
//   branch (branch_id = NULL).
app.delete('/branches/:id', authenticateToken, requireRole('Admin'), async (req: AuthenticatedRequest, res: Response) => {
    const id = parseId(req.params.id);
    if (id === null) {
        return res.status(400).json({ error: 'Invalid branch id' });
    }
    let client;
    try {
        client = await pool.connect();
        await client.query('BEGIN');
        // Same lock as POST /reservations, so no booking can slip in meanwhile.
        await client.query("SELECT pg_advisory_xact_lock(hashtext('reservations'))");

        const branch = await client.query('SELECT branch_name FROM branch WHERE id = $1 FOR UPDATE', [id]);
        if (branch.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ error: 'Branch not found' });
        }

        // Upcoming = not finished yet (includes a session that is in progress).
        const upcoming = await client.query(
            `SELECT COUNT(*)::int AS count
             FROM reservations r
             LEFT JOIN services s ON LOWER(s.name) = LOWER(r.service)
             LEFT JOIN branch_services bs ON bs.service_id = s.id AND bs.branch_id = r.branch_id
             WHERE r.branch_id = $1
               AND r.date_time + COALESCE(bs.duration_per_session, s.duration_per_session, '01:00'::time) > ${salonNow('$2')}`,
            [id, SALON_TZ]
        );
        const upcomingCount: number = upcoming.rows[0].count;
        if (upcomingCount > 0) {
            await client.query('ROLLBACK');
            return res.status(409).json({
                error: upcomingCount === 1
                    ? "This branch still has 1 upcoming reservation, so it can't be deleted until it has taken place."
                    : `This branch still has ${upcomingCount} upcoming reservations, so it can't be deleted until they have taken place.`,
                upcoming_reservations: upcomingCount,
            });
        }

        const services = await client.query('DELETE FROM branch_services WHERE branch_id = $1', [id]);
        const past = await client.query('UPDATE reservations SET branch_id = NULL WHERE branch_id = $1', [id]);
        await client.query('DELETE FROM branch WHERE id = $1', [id]);
        await client.query('COMMIT');

        res.json({
            id,
            branch_name: branch.rows[0].branch_name,
            services_removed: services.rowCount,
            past_reservations_kept: past.rowCount,
        });
    } catch (error) {
        await client?.query('ROLLBACK').catch(() => undefined);
        console.error(error);
        res.status(500).json({ error: 'An error occurred while deleting the branch' });
    } finally {
        client?.release();
    }
});

// ---------- Branch-services endpoints ----------
// Adds a service to a branch. Reuses the existing service when one with the same
// name (case-insensitive) already exists instead of creating a duplicate.
app.post('/branch-services', authenticateToken, requireRole('Admin'), async (req: AuthenticatedRequest, res: Response) => {
    const branch_id = parseId(req.body?.branch_id);
    const serviceName = text(req.body?.service_name);
    const duration_per_session = req.body?.duration_per_session;
    if (branch_id === null) {
        return res.status(400).json({ error: 'Please choose a valid branch' });
    }
    if (!serviceName || serviceName.length > 50) {
        return res.status(400).json({ error: SERVICE_NAME_ERROR });
    }
    if (!isValidDuration(duration_per_session)) {
        return res.status(400).json({ error: DURATION_ERROR });
    }

    let client;
    try {
        client = await pool.connect();
        await client.query('BEGIN');
        // Serialize so two concurrent requests can't both create the same service.
        await client.query("SELECT pg_advisory_xact_lock(hashtext('services'))");

        const branch = await client.query('SELECT opening_time, closing_time FROM branch WHERE id = $1 FOR SHARE', [branch_id]);
        if (branch.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ error: 'Branch not found' });
        }
        const span = toSeconds(branch.rows[0].closing_time) - toSeconds(branch.rows[0].opening_time);
        if (toSeconds(duration_per_session) > span) {
            await client.query('ROLLBACK');
            return res.status(400).json({
                error: `Duration is longer than this branch's opening hours (${formatSeconds(span)})`
            });
        }

        const existingService = await client.query(
            'SELECT id FROM services WHERE LOWER(name) = LOWER($1) ORDER BY id LIMIT 1',
            [serviceName]
        );
        const service_id: number = existingService.rows.length > 0
            ? existingService.rows[0].id
            : (await client.query(
                'INSERT INTO services (name, duration_per_session) VALUES ($1, $2) RETURNING id',
                [serviceName, duration_per_session]
            )).rows[0].id;

        const existingLink = await client.query(
            'SELECT 1 FROM branch_services WHERE branch_id = $1 AND service_id = $2',
            [branch_id, service_id]
        );
        if (existingLink.rows.length > 0) {
            await client.query('ROLLBACK');
            return res.status(409).json({ error: 'This branch already offers this service' });
        }

        const result = await client.query(
            'INSERT INTO branch_services (branch_id, service_id, duration_per_session) VALUES ($1, $2, $3) RETURNING *',
            [branch_id, service_id, duration_per_session]
        );
        await client.query('COMMIT');
        res.status(201).json(result.rows[0]);
    } catch (error) {
        await client?.query('ROLLBACK').catch(() => undefined);
        if (isUniqueViolation(error)) {
            return res.status(409).json({ error: 'This branch already offers this service' });
        }
        console.error(error);
        res.status(500).json({ error: 'An error occurred while adding service to branch' });
    } finally {
        client?.release();
    }
});

app.get('/branches-services', async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT b.id, b.branch_name, b.branch_location, b.opening_time, b.closing_time,
                   COALESCE(
                       json_agg(json_build_object('id', s.id, 'name', s.name, 'duration', bs.duration_per_session)
                                ORDER BY s.name)
                           FILTER (WHERE s.id IS NOT NULL),
                       '[]'
                   ) as services
            FROM branch b
            LEFT JOIN branch_services bs ON b.id = bs.branch_id
            LEFT JOIN services s ON bs.service_id = s.id
            GROUP BY b.id
            ORDER BY b.id
        `);
        res.json(result.rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'An error occurred while fetching branches and services' });
    }
});

app.get('/branch-services/:branchId', async (req, res) => {
    const branchId = parseId(req.params.branchId);
    if (branchId === null) {
        return res.status(400).json({ error: 'Invalid branch id' });
    }
    try {
        const branch = await pool.query('SELECT 1 FROM branch WHERE id = $1', [branchId]);
        if (branch.rows.length === 0) {
            return res.status(404).json({ error: 'Branch not found' });
        }
        const result = await pool.query(
            `SELECT s.id, s.name, bs.duration_per_session
             FROM services s JOIN branch_services bs ON s.id = bs.service_id
             WHERE bs.branch_id = $1 ORDER BY s.name`,
            [branchId]
        );
        res.json(result.rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'An error occurred while fetching branch services' });
    }
});

// ---------- Auth endpoints ----------
// Emails are compared case-insensitively and stored lowercase.
const normalizeEmail = (value: unknown) => text(value).toLowerCase();

app.post('/register', registerLimiter, async (req, res) => {
    const fullname = text(req.body?.fullname);
    const email = normalizeEmail(req.body?.email);
    const phone_number = text(req.body?.phone_number);
    const password = req.body?.password;

    if (!fullname || fullname.length > 100) {
        return res.status(400).json({ error: 'Full name is required (max 100 characters)' });
    }
    if (!EMAIL_RE.test(email) || email.length > 100) {
        return res.status(400).json({ error: 'Please enter a valid email address' });
    }
    if (!isValidPhone(phone_number)) {
        return res.status(400).json({ error: PHONE_ERROR });
    }
    // bcrypt only uses the first 72 bytes of a password.
    if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72) {
        return res.status(400).json({ error: 'Password must be at least 8 characters and at most 72 bytes long' });
    }

    try {
        const userExists = await pool.query('SELECT 1 FROM users WHERE LOWER(email) = $1', [email]);
        if (userExists.rows.length > 0) {
            return res.status(400).json({ error: 'User already exists' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const result = await pool.query(
            'INSERT INTO users (fullname, email, phone_number, password, role) VALUES ($1, $2, $3, $4, $5) RETURNING *',
            [fullname, email, phone_number, hashedPassword, 'Customer']
        );

        const token = jwt.sign(
            { userId: result.rows[0].user_id, role: 'Customer' },
            JWT_SECRET,
            { expiresIn: JWT_EXPIRES_IN }
        );

        res.status(201).json({
            user: {
                user_id: result.rows[0].user_id,
                fullname: result.rows[0].fullname,
                email: result.rows[0].email,
                phone_number: result.rows[0].phone_number,
                role: 'Customer'
            },
            token
        });
    } catch (error) {
        // Two simultaneous registrations of the same email.
        if (isUniqueViolation(error)) {
            return res.status(400).json({ error: 'User already exists' });
        }
        console.error('Registration error:', error);
        res.status(500).json({ error: 'An error occured during registration process' });
    }
});

// Compared against when the email doesn't exist, so the response time doesn't
// reveal whether an account is registered. Same cost as the stored hashes.
const DUMMY_PASSWORD_HASH = bcrypt.hashSync('dummy-password-for-timing', 10);

app.post('/login', loginLimiter, async (req, res) => {
    const email = normalizeEmail(req.body?.email);
    const password = req.body?.password;
    if (!email || typeof password !== 'string' || !password) {
        return res.status(400).json({ error: 'Email and password are required' });
    }
    try {
        const result = await pool.query('SELECT * FROM users WHERE LOWER(email) = $1', [email]);
        const user = result.rows[0];
        const isValidPassword = await bcrypt.compare(password, user ? user.password : DUMMY_PASSWORD_HASH);

        // Same status and message for "unknown email" and "wrong password".
        if (!user || !isValidPassword) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }

        const token = jwt.sign(
            { userId: user.user_id, role: user.role },
            JWT_SECRET,
            { expiresIn: JWT_EXPIRES_IN }
        );

        res.json({
            user: {
                user_id: user.user_id,
                fullname: user.fullname,
                email: user.email,
                phone_number: user.phone_number,
                role: user.role
            },
            token
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ error: 'An error occured during login' });
    }
});

// ---------- Fallbacks (always JSON) ----------
app.use((req, res) => {
    res.status(404).json({ error: 'Not found' });
});

// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((err: { type?: string; status?: number }, req: Request, res: Response, _next: NextFunction) => {
    if (err.type === 'entity.parse.failed') {
        return res.status(400).json({ error: 'Request body must be valid JSON' });
    }
    if (err.type === 'entity.too.large') {
        return res.status(413).json({ error: 'Request body is too large' });
    }
    console.error(err);
    res.status(err.status && err.status >= 400 && err.status < 500 ? err.status : 500)
        .json({ error: 'Something went wrong' });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
