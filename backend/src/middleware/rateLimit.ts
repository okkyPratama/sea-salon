import { Request, Response, NextFunction } from 'express';

// Per-IP fixed-window rate limiter.
//
// With Upstash Redis configured (UPSTASH_REDIS_REST_URL/_TOKEN, or the
// KV_REST_API_URL/_TOKEN names the Vercel Marketplace integration injects), the
// counters live in Redis and are shared by every serverless instance.
// Without it, they live in this process's memory, which is fine for the single
// Docker backend but resets whenever a serverless instance is recycled.

const REDIS_URL = (process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '').replace(/\/+$/, '');
const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '';
const useRedis = Boolean(REDIS_URL && REDIS_TOKEN);

// Count one hit in Redis; returns the hit count for the current window.
const redisHit = async (key: string, windowMs: number): Promise<number> => {
    const response = await fetch(`${REDIS_URL}/pipeline`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${REDIS_TOKEN}`, 'Content-Type': 'application/json' },
        body: JSON.stringify([
            ['INCR', key],
            ['PEXPIRE', key, String(windowMs)],
        ]),
        signal: AbortSignal.timeout(1500),
    });
    if (!response.ok) throw new Error(`Redis responded with ${response.status}`);
    const results = (await response.json()) as { result?: unknown; error?: string }[];
    const count = Number(results[0]?.result);
    if (results[0]?.error || !Number.isFinite(count)) throw new Error(results[0]?.error || 'Unexpected Redis response');
    return count;
};

export const rateLimit = (name: string, max: number, windowMs: number) => {
    const hits = new Map<string, { count: number; resetAt: number }>();

    const memoryHit = (ip: string, now: number) => {
        let entry = hits.get(ip);
        if (!entry || entry.resetAt <= now) {
            entry = { count: 0, resetAt: now + windowMs };
            hits.set(ip, entry);
        }
        entry.count += 1;
        if (hits.size > 10_000) {
            for (const [k, v] of hits) if (v.resetAt <= now) hits.delete(k);
        }
        return entry;
    };

    return async (req: Request, res: Response, next: NextFunction) => {
        const now = Date.now();
        const ip = req.ip ?? 'unknown';
        let count: number;
        let resetAt: number;

        if (useRedis) {
            // Windows are aligned to the clock so every instance uses the same key.
            const windowStart = Math.floor(now / windowMs) * windowMs;
            resetAt = windowStart + windowMs;
            try {
                count = await redisHit(`ratelimit:${name}:${ip}:${windowStart}`, windowMs);
            } catch (error) {
                // Don't lock everyone out when Redis is unreachable: fall back to memory.
                console.error(`Rate limiter: Redis unavailable, using memory (${(error as Error).message})`);
                ({ count, resetAt } = memoryHit(ip, now));
            }
        } else {
            ({ count, resetAt } = memoryHit(ip, now));
        }

        if (count > max) {
            res.set('Retry-After', String(Math.max(1, Math.ceil((resetAt - now) / 1000))));
            return res.status(429).json({ error: 'Too many requests. Please try again later.' });
        }
        next();
    };
};
