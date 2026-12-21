// Vercel Function that serves the Express API (backend/src/app.ts).
// vercel.json rewrites every /api/* request here. The browser calls /api/login,
// /api/branches, ..., while the Express routes are /login, /branches, ... (the
// same as behind nginx in the Docker setup), so the /api prefix is removed first.
import type { IncomingMessage, ServerResponse } from "http";
import app from "../backend/src/app";

export default function handler(req: IncomingMessage, res: ServerResponse) {
    const url = (req.url || "/").replace(/^\/api(?=\/|\?|$)/, "");
    req.url = url.startsWith("/") ? url : `/${url}`;
    return app(req, res);
}
