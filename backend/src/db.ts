import { Pool, PoolConfig, types } from "pg";
import { attachDatabasePool } from "@vercel/functions";

// Reservation times are the salon's local wall-clock time (TIMESTAMP without time
// zone). Return them exactly as stored, e.g. "2024-06-01T10:00:00", instead of
// letting node-postgres convert them through the server's time zone.
const TIMESTAMP_OID = 1114;
types.setTypeParser(TIMESTAMP_OID, (value) => value.replace(' ', 'T'));

// A hosted database (Neon, Supabase, ...) is configured with one connection
// string; the Vercel Marketplace integrations inject DATABASE_URL or POSTGRES_URL.
// Its "?sslmode=require" turns on SSL. Without one, the separate DB_* variables
// are used, as in the Docker setup.
const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL;

const config: PoolConfig = connectionString
    ? { connectionString }
    : {
        user: process.env.DB_USER,
        host: process.env.DB_HOST,
        database: process.env.DB_NAME || 'sea_salon',
        password: process.env.DB_PASSWORD,
        port: parseInt(process.env.DB_PORT || '5432'),
    };

if (process.env.VERCEL) {
    // Many function instances can run at once, each with its own pool, so keep
    // each pool small (use the provider's pooled connection string) and let idle
    // connections close quickly.
    config.max = Number(process.env.DB_POOL_MAX) || 5;
    config.idleTimeoutMillis = 5000;
}

export const pool = new Pool(config);

if (process.env.VERCEL) {
    // Closes idle connections before Vercel suspends the function instance,
    // so they don't pile up on the database.
    attachDatabasePool(pool);
}
