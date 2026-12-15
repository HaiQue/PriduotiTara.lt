import { createHash, randomBytes } from 'node:crypto';
import type { Request, Response, NextFunction, RequestHandler } from 'express';
import { and, eq, gt, lt } from 'drizzle-orm';
import type { BusinessStatus, Role } from '@priduotitara/shared';
import type { Db } from './db/client';
import { businesses, sessions, users } from './db/schema';
import { env } from './env';
import { HttpError } from './lib/http';

export const SESSION_COOKIE = 'pt_session';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  businessId: string | null;
  /** Verslo paskyros būsena (tik rolei „business“). */
  businessStatus: BusinessStatus | null;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export const authUserSelect = {
  id: users.id,
  email: users.email,
  name: users.name,
  role: users.role,
  businessId: users.businessId,
  businessStatus: businesses.status,
};

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export async function createSession(db: Db, res: Response, userId: string) {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + env.sessionDays * 86400_000);
  await db.insert(sessions).values({ id: hashToken(token), userId, expiresAt });
  // Pasinaudojame proga išvalyti pasibaigusias sesijas.
  await db.delete(sessions).where(lt(sessions.expiresAt, new Date()));
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.isProd,
    expires: expiresAt,
    path: '/',
  });
}

export async function destroySession(db: Db, req: Request, res: Response) {
  const token = req.cookies?.[SESSION_COOKIE];
  if (typeof token === 'string') await db.delete(sessions).where(eq(sessions.id, hashToken(token)));
  res.clearCookie(SESSION_COOKIE, { path: '/' });
}

/** Nuskaito sesiją iš slapuko ir prideda req.user. */
export function loadUser(db: Db): RequestHandler {
  return async (req, _res, next) => {
    const token = req.cookies?.[SESSION_COOKIE];
    if (typeof token === 'string' && token.length > 0) {
      const [row] = await db
        .select(authUserSelect)
        .from(sessions)
        .innerJoin(users, eq(users.id, sessions.userId))
        .leftJoin(businesses, eq(businesses.id, users.businessId))
        .where(and(eq(sessions.id, hashToken(token)), gt(sessions.expiresAt, new Date())))
        .limit(1);
      if (row) req.user = row;
    }
    next();
  };
}

export function requireRole(...roles: Role[]): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(new HttpError(401, 'Reikia prisijungti'));
    if (!roles.includes(req.user.role)) return next(new HttpError(403, 'Neturite teisės'));
    next();
  };
}

/**
 * Paprasta CSRF apsauga: keičiančios užklausos turi būti JSON. Naršyklė negali
 * siųsti JSON į kitą domeną be CORS leidimo, o mes jo neduodame.
 */
export const requireJson: RequestHandler = (req, _res, next) => {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !req.is('application/json')) {
    return next(new HttpError(415, 'Tikimasi JSON'));
  }
  next();
};
