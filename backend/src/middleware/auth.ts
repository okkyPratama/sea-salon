import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { JWT_SECRET } from '../config';
import { pool } from '../db';

export type Role = 'Customer' | 'Admin';

export interface AuthenticatedRequest extends Request {
  user?: {
    userId: number;
    role: Role;
  };
}

// 401 = not logged in / invalid or expired token (the frontend logs the user out).
// The user is looked up on every request, so a token stops working as soon as the
// account is deleted, and a role change takes effect immediately.
export const authenticateToken = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const [scheme, token] = (req.headers['authorization'] ?? '').trim().split(/\s+/);

  if (scheme?.toLowerCase() !== 'bearer' || !token) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  let payload: { userId?: unknown };
  try {
    payload = jwt.verify(token, JWT_SECRET) as { userId?: unknown };
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }

  try {
    const result = await pool.query('SELECT user_id, role FROM users WHERE user_id = $1', [payload.userId]);
    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid or expired token' });
    }
    req.user = { userId: result.rows[0].user_id, role: result.rows[0].role };
    next();
  } catch (error) {
    next(error);
  }
};

// 403 = logged in, but the role is not allowed. Use after authenticateToken.
export const requireRole = (...roles: Role[]) =>
  (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'You do not have permission to perform this action' });
    }
    next();
  };
