import 'dotenv/config';

// Secret used to sign and verify JWTs. There is deliberately no fallback value:
// a hardcoded default would be public (it lives in the repo) and the server
// would silently run with it.
const jwtSecret = process.env.JWT_TOKEN;
if (!jwtSecret) {
    console.error('JWT_TOKEN is not set. Add it to backend/.env (see .env.example) and restart.');
    process.exit(1);
}

export const JWT_SECRET: string = jwtSecret;
export const JWT_EXPIRES_IN = '1h';

// Time zone of the salons. Reservation times are stored as local wall-clock time,
// so "now" (for "is this booking in the future?" / "upcoming reservations") must be
// computed in this zone, not in the database's or the server's zone.
export const SALON_TZ = process.env.SALON_TZ || 'Asia/Jakarta';
