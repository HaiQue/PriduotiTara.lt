import type { RequestHandler } from 'express';
import { HttpError } from './http';

/**
 * Paprastas ribojimas pagal IP, laikomas atmintyje. Keliems serverio egzemplioriams
 * (pvz. Netlify Functions) jis veikia kiekviename atskirai – to pakanka apsaugai nuo
 * atsitiktinio šlamšto; rimtesnei apsaugai reikės Redis ar pan.
 */
export function rateLimit({ max, windowMs, message }: { max: number; windowMs: number; message: string }): RequestHandler {
  const hits = new Map<string, { count: number; until: number }>();
  return (req, _res, next) => {
    const now = Date.now();
    const key = req.ip ?? 'unknown';
    const h = hits.get(key);
    if (!h || h.until <= now) hits.set(key, { count: 1, until: now + windowMs });
    else if (h.count >= max) return next(new HttpError(429, message));
    else h.count += 1;
    if (hits.size > 10_000) for (const [k, v] of hits) if (v.until <= now) hits.delete(k);
    next();
  };
}
