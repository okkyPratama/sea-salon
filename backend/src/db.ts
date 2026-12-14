import { Pool, types } from "pg";

// Reservation times are the salon's local wall-clock time (TIMESTAMP without time
// zone). Return them exactly as stored, e.g. "2024-06-01T10:00:00", instead of
// letting node-postgres convert them through the server's time zone.
const TIMESTAMP_OID = 1114;
types.setTypeParser(TIMESTAMP_OID, (value) => value.replace(' ', 'T'));

export const pool = new Pool({
    user: process.env.DB_USER,
    host: process.env.DB_HOST,
    database: process.env.DB_NAME || 'sea_salon',
    password: process.env.DB_PASSWORD,
    port: parseInt(process.env.DB_PORT || '5432')
});
