import { Router } from 'express';
import { z } from 'zod';
import { eq } from 'drizzle-orm';
import type { Db } from '../db/client';
import { users } from '../db/schema';
import { createSession, destroySession, requireRole } from '../auth';
import { hashPassword, verifyPassword } from '../lib/password';
import { HttpError } from '../lib/http';

const loginSchema = z.object({ email: z.string().trim().toLowerCase(), password: z.string().min(1) });

/**
 * Nesėkmingų prisijungimų ribojimas (IP + el. paštas), laikomas atmintyje.
 * Po 10 nesėkmių – 10 min. pertrauka. Sėkmingas prisijungimas skaitiklį išvalo.
 */
const MAX_FAILURES = 10;
const WINDOW_MS = 10 * 60_000;
const failures = new Map<string, { count: number; until: number }>();
function assertNotThrottled(key: string) {
  const a = failures.get(key);
  if (a && a.until > Date.now() && a.count >= MAX_FAILURES) throw new HttpError(429, 'Per daug bandymų, pabandykite po kelių minučių');
}
function recordFailure(key: string) {
  const now = Date.now();
  const a = failures.get(key);
  if (!a || a.until <= now) failures.set(key, { count: 1, until: now + WINDOW_MS });
  else a.count += 1;
  if (failures.size > 10_000) for (const [k, v] of failures) if (v.until <= now) failures.delete(k);
}

export function authRoutes(db: Db) {
  const r = Router();

  r.post('/login', async (req, res) => {
    const { email, password } = loginSchema.parse(req.body);
    const key = `${req.ip ?? 'unknown'}|${email}`;
    assertNotThrottled(key);
    const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      recordFailure(key);
      throw new HttpError(401, 'Neteisingas el. paštas arba slaptažodis');
    }
    failures.delete(key);
    await createSession(db, res, user.id);
    res.json({ user: { id: user.id, email: user.email, name: user.name, role: user.role, businessId: user.businessId } });
  });

  r.post('/logout', async (req, res) => {
    await destroySession(db, req, res);
    res.json({ ok: true });
  });

  r.get('/me', (req, res) => {
    res.json({ user: req.user ?? null });
  });

  r.post('/password', requireRole('admin', 'business', 'collector'), async (req, res) => {
    const body = z.object({ current: z.string(), next: z.string().min(8, 'Bent 8 simboliai') }).parse(req.body);
    const [user] = await db.select().from(users).where(eq(users.id, req.user!.id));
    if (!user || !(await verifyPassword(body.current, user.passwordHash))) throw new HttpError(400, 'Neteisingas dabartinis slaptažodis');
    await db
      .update(users)
      .set({ passwordHash: await hashPassword(body.next) })
      .where(eq(users.id, user.id));
    res.json({ ok: true });
  });

  return r;
}
