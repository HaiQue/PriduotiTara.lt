import { Router } from 'express';
import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { BUSINESS_TYPES, VOLUME_OPTIONS, isValidIban } from '@priduotitara/shared';
import type { Db } from '../db/client';
import { businesses, collectors, leads, locations, recipients } from '../db/schema';
import { rateLimit } from '../lib/rate-limit';
import { invalidateConfirmation } from '../services/split';
import { encryptIban } from '../lib/crypto';
import { audit } from '../lib/audit';
import { HttpError, notFound } from '../lib/http';

const leadSchema = z.object({
  company: z.string().trim().min(2, 'Įveskite pavadinimą').max(120),
  contact: z.string().trim().min(2, 'Įveskite vardą').max(120),
  phone: z.string().trim().max(40).default(''),
  email: z.email('Neteisingas el. paštas').trim().toLowerCase(),
  businessType: z.enum(BUSINESS_TYPES),
  volume: z.enum(VOLUME_OPTIONS),
  address: z.string().trim().max(200).default(''),
});

const collectorApplicationSchema = z.object({
  name: z.string().trim().min(2, 'Įveskite vardą').max(120),
  phone: z.string().trim().min(6, 'Įveskite telefoną').max(40),
  email: z.union([z.email('Neteisingas el. paštas').trim().toLowerCase(), z.literal('')]).default(''),
  area: z.string().trim().max(80).default(''),
});

export function publicRoutes(db: Db) {
  const r = Router();
  const formLimit = rateLimit({ max: 10, windowMs: 60 * 60_000, message: 'Per daug užklausų, pabandykite vėliau' });

  r.post('/leads', formLimit, async (req, res) => {
    const data = leadSchema.parse(req.body);
    await db.insert(leads).values(data);
    res.status(201).json({ ok: true });
  });

  /** Norintys tapti surinkėjais – atsiranda administratoriaus sąraše kaip „laukia“. */
  r.post('/collectors', formLimit, async (req, res) => {
    const data = collectorApplicationSchema.parse(req.body);
    await db.insert(collectors).values({ ...data, email: data.email || null, status: 'pending' });
    res.status(201).json({ ok: true });
  });

  async function findInvite(token: string) {
    if (token.length < 20) throw notFound('Nuoroda negalioja');
    const [row] = await db
      .select({ id: recipients.id, name: recipients.name, locationId: recipients.locationId, businessName: businesses.name })
      .from(recipients)
      .innerJoin(locations, eq(locations.id, recipients.locationId))
      .innerJoin(businesses, eq(businesses.id, locations.businessId))
      .where(eq(recipients.inviteToken, token))
      .limit(1);
    if (!row) throw notFound('Nuoroda negalioja arba jau panaudota');
    return row;
  }

  r.get('/invite/:token', async (req, res) => {
    const row = await findInvite(req.params.token);
    res.json({ name: row.name, businessName: row.businessName });
  });

  r.post('/invite/:token', async (req, res) => {
    const row = await findInvite(req.params.token);
    const { iban } = z.object({ iban: z.string() }).parse(req.body);
    if (!isValidIban(iban)) throw new HttpError(400, 'Neteisingas IBAN');
    await db
      .update(recipients)
      .set({ iban: encryptIban(iban), inviteToken: null })
      .where(eq(recipients.id, row.id));
    // Pasikeitus gavėjų duomenims, klientas turi patvirtinti pasidalijimą iš naujo.
    await invalidateConfirmation(db, row.locationId);
    await audit(db, req, 'recipient.iban_via_invite', 'recipient', row.id);
    res.json({ ok: true });
  });

  return r;
}
