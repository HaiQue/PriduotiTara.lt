import { randomBytes } from 'node:crypto';
import { Router, type Request } from 'express';
import { z } from 'zod';
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { ACTIVE_PICKUP_STATUSES, BAG_OPTIONS, WINDOW_OPTIONS, isValidIban, normalizeIban, shares } from '@priduotitara/shared';
import type { Db } from '../db/client';
import { collectors, locations, payouts, pickups, recipients, splitConfirmations } from '../db/schema';
import { requireRole } from '../auth';
import { HttpError, notFound } from '../lib/http';
import { currentPeriod, isPeriod } from '../services/period';
import { earningsByLocation, previewSplit } from '../services/payouts';
import { invalidateConfirmation } from '../services/split';
import { encryptIban, maskStored } from '../lib/crypto';
import { audit } from '../lib/audit';

const uuid = z.uuid();

export function businessRoutes(db: Db) {
  const r = Router();
  r.use(requireRole('business'));

  /** Grąžina padalinį, jei jis priklauso prisijungusio vartotojo verslui. */
  async function ownLocation(req: Request, id?: unknown) {
    const businessId = req.user!.businessId;
    if (!businessId) throw new HttpError(403, 'Paskyra nesusieta su verslu');
    if (id === undefined || id === '') {
      const [first] = await db
        .select()
        .from(locations)
        .where(eq(locations.businessId, businessId))
        .orderBy(asc(locations.createdAt))
        .limit(1);
      if (!first) throw notFound('Padalinys nerastas');
      return first;
    }
    const parsed = uuid.safeParse(id);
    if (!parsed.success) throw notFound('Padalinys nerastas');
    const [loc] = await db
      .select()
      .from(locations)
      .where(and(eq(locations.id, parsed.data), eq(locations.businessId, businessId)))
      .limit(1);
    if (!loc) throw notFound('Padalinys nerastas');
    return loc;
  }

  async function ownRecipient(req: Request, id: string) {
    const parsed = uuid.safeParse(id);
    if (!parsed.success) throw notFound('Gavėjas nerastas');
    const [rec] = await db.select().from(recipients).where(eq(recipients.id, parsed.data)).limit(1);
    if (!rec) throw notFound('Gavėjas nerastas');
    await ownLocation(req, rec.locationId);
    return rec;
  }

  r.get('/locations', async (req, res) => {
    const rows = await db.select().from(locations).where(eq(locations.businessId, req.user!.businessId!)).orderBy(asc(locations.createdAt));
    res.json({ locations: rows });
  });

  r.patch('/locations/:id', async (req, res) => {
    const loc = await ownLocation(req, req.params.id);
    const body = z
      .object({
        address: z.string().trim().max(200).optional(),
        pickupNote: z.string().trim().max(300).optional(),
        scheduleNote: z.string().trim().max(200).optional(),
      })
      .parse(req.body);
    const [updated] = await db.update(locations).set(body).where(eq(locations.id, loc.id)).returning();
    res.json({ location: updated });
  });

  r.get('/overview', async (req, res) => {
    const loc = await ownLocation(req, req.query.locationId);
    const period = currentPeriod();
    const active = await db
      .select({
        id: pickups.id,
        number: pickups.number,
        status: pickups.status,
        bags: pickups.bags,
        window: pickups.window,
        scheduledAt: pickups.scheduledAt,
        createdAt: pickups.createdAt,
        assignedAt: pickups.assignedAt,
        pickedUpAt: pickups.pickedUpAt,
        collectorName: collectors.name,
      })
      .from(pickups)
      .leftJoin(collectors, eq(collectors.id, pickups.collectorId))
      .where(and(eq(pickups.locationId, loc.id), inArray(pickups.status, ACTIVE_PICKUP_STATUSES)))
      .orderBy(asc(pickups.createdAt));
    const recent = await db
      .select({
        id: pickups.id,
        number: pickups.number,
        deliveredAt: pickups.deliveredAt,
        units: pickups.units,
        depositCents: pickups.depositCents,
        collectorName: collectors.name,
      })
      .from(pickups)
      .leftJoin(collectors, eq(collectors.id, pickups.collectorId))
      .where(and(eq(pickups.locationId, loc.id), eq(pickups.status, 'delivered')))
      .orderBy(desc(pickups.deliveredAt))
      .limit(8);
    const e = (await earningsByLocation(db, period, loc.id)).get(loc.id) ?? { units: 0, depositCents: 0, pickupCount: 0 };
    const recs = await db
      .select({ name: recipients.name })
      .from(recipients)
      .where(and(eq(recipients.locationId, loc.id), eq(recipients.active, true)))
      .orderBy(asc(recipients.createdAt));
    res.json({
      location: loc,
      period,
      active,
      month: { ...e, clientCents: shares(e.depositCents).clientCents },
      recipients: recs.map((x) => x.name),
      recent: recent.map((p) => ({ ...p, clientCents: shares(p.depositCents ?? 0).clientCents })),
    });
  });

  const pickupSchema = z
    .object({
      locationId: z.uuid().optional(),
      bags: z.enum(BAG_OPTIONS),
      window: z.enum(WINDOW_OPTIONS),
      scheduledAt: z.iso.datetime({ offset: true }).optional(),
      note: z.string().trim().max(300).default(''),
    })
    .refine((v) => v.window !== 'scheduled' || !!v.scheduledAt, { message: 'Pasirinkite laiką', path: ['scheduledAt'] });

  r.post('/pickups', async (req, res) => {
    const body = pickupSchema.parse(req.body);
    if (req.user!.businessStatus !== 'active') {
      throw new HttpError(403, 'Paskyra dar laukia patvirtinimo – susisieksime per 1 darbo dieną');
    }
    const loc = await ownLocation(req, body.locationId);
    const [open] = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(pickups)
      .where(and(eq(pickups.locationId, loc.id), eq(pickups.status, 'pending')));
    if ((open?.c ?? 0) >= 3) throw new HttpError(409, 'Jau turite laukiančių užsakymų');
    const [created] = await db
      .insert(pickups)
      .values({
        locationId: loc.id,
        bags: body.bags,
        window: body.window,
        scheduledAt: body.scheduledAt ? new Date(body.scheduledAt) : null,
        note: body.note,
      })
      .returning();
    res.status(201).json({ pickup: created });
  });

  r.post('/pickups/:id/cancel', async (req, res) => {
    const id = uuid.safeParse(req.params.id);
    if (!id.success) throw notFound();
    const [p] = await db.select().from(pickups).where(eq(pickups.id, id.data)).limit(1);
    if (!p) throw notFound();
    await ownLocation(req, p.locationId);
    if (!['pending', 'assigned'].includes(p.status)) throw new HttpError(409, 'Šio užsakymo atšaukti nebegalima');
    await db.update(pickups).set({ status: 'cancelled', cancelledAt: new Date() }).where(eq(pickups.id, p.id));
    res.json({ ok: true });
  });

  r.get('/pickups', async (req, res) => {
    const loc = await ownLocation(req, req.query.locationId);
    const rows = await db
      .select({
        id: pickups.id,
        number: pickups.number,
        status: pickups.status,
        bags: pickups.bags,
        createdAt: pickups.createdAt,
        deliveredAt: pickups.deliveredAt,
        units: pickups.units,
        depositCents: pickups.depositCents,
        receiptNo: pickups.receiptNo,
        collectorName: collectors.name,
      })
      .from(pickups)
      .leftJoin(collectors, eq(collectors.id, pickups.collectorId))
      .where(eq(pickups.locationId, loc.id))
      .orderBy(desc(pickups.createdAt))
      .limit(200);
    res.json({ pickups: rows.map((p) => ({ ...p, clientCents: shares(p.depositCents ?? 0).clientCents })) });
  });

  // ---- Pasidalijimas ----

  async function splitState(locId: string, period: string) {
    const [loc] = await db.select().from(locations).where(eq(locations.id, locId));
    const recs = await db
      .select()
      .from(recipients)
      .where(and(eq(recipients.locationId, locId), eq(recipients.active, true)))
      .orderBy(asc(recipients.createdAt));
    const e = (await earningsByLocation(db, period, locId)).get(locId) ?? { units: 0, depositCents: 0, pickupCount: 0 };
    const { collectorCents, clientCents } = shares(e.depositCents);
    const preview = previewSplit(clientCents, recs, loc!.splitMode);
    const [conf] = await db
      .select()
      .from(splitConfirmations)
      .where(and(eq(splitConfirmations.locationId, locId), eq(splitConfirmations.period, period)));
    const history = await db
      .select({
        period: payouts.period,
        cents: sql<number>`sum(${payouts.amountCents})::int`,
        count: sql<number>`count(distinct ${payouts.recipientId})::int`,
        paid: sql<boolean>`bool_and(${payouts.status} = 'paid')`,
      })
      .from(payouts)
      .where(and(eq(payouts.locationId, locId), eq(payouts.kind, 'client')))
      .groupBy(payouts.period)
      .orderBy(desc(payouts.period))
      .limit(12);
    return {
      period,
      splitMode: loc!.splitMode,
      totals: { ...e, collectorCents, clientCents },
      recipients: recs.map((x) => {
        const line = preview.lines.find((l) => l.recipientId === x.id);
        return {
          id: x.id,
          name: x.name,
          role: x.role,
          email: x.email,
          ibanMasked: maskStored(x.iban),
          invitePending: !!x.inviteToken,
          inviteToken: x.inviteToken,
          pct: x.pct,
          previewPct: line?.pct ?? 0,
          previewCents: line?.cents ?? 0,
        };
      }),
      problem: preview.error,
      confirmed: !!conf,
      confirmedAt: conf?.confirmedAt ?? null,
      history,
    };
  }

  r.get('/split', async (req, res) => {
    const loc = await ownLocation(req, req.query.locationId);
    const period = isPeriod(req.query.period) ? req.query.period : currentPeriod();
    res.json(await splitState(loc.id, period));
  });

  r.put('/split', async (req, res) => {
    const body = z
      .object({
        locationId: z.uuid().optional(),
        mode: z.enum(['equal', 'custom']),
        pcts: z.array(z.object({ id: z.uuid(), pct: z.number().int().min(0).max(100) })).default([]),
      })
      .parse(req.body);
    const loc = await ownLocation(req, body.locationId);
    await db.transaction(async (tx) => {
      await tx.update(locations).set({ splitMode: body.mode }).where(eq(locations.id, loc.id));
      for (const p of body.pcts) {
        await tx
          .update(recipients)
          .set({ pct: p.pct })
          .where(and(eq(recipients.id, p.id), eq(recipients.locationId, loc.id)));
      }
    });
    await invalidateConfirmation(db, loc.id);
    await audit(db, req, 'split.update', 'location', loc.id, { mode: body.mode, pcts: body.pcts });
    res.json(await splitState(loc.id, currentPeriod()));
  });

  r.post('/split/confirm', async (req, res) => {
    const body = z.object({ locationId: z.uuid().optional() }).parse(req.body);
    const loc = await ownLocation(req, body.locationId);
    const period = currentPeriod();
    const state = await splitState(loc.id, period);
    if (state.problem) throw new HttpError(400, state.problem);
    await db.insert(splitConfirmations).values({ locationId: loc.id, period, confirmedBy: req.user!.id }).onConflictDoNothing();
    await audit(db, req, 'split.confirm', 'location', loc.id, {
      period,
      lines: state.recipients.map((r) => ({ id: r.id, pct: r.previewPct, cents: r.previewCents })),
    });
    res.json(await splitState(loc.id, period));
  });

  const recipientSchema = z.object({
    name: z.string().trim().min(2, 'Įveskite vardą').max(120),
    role: z.string().trim().max(60).default(''),
    email: z.union([z.email('Neteisingas el. paštas'), z.literal('')]).optional(),
    iban: z.string().optional(),
  });

  r.post('/recipients', async (req, res) => {
    const body = recipientSchema.extend({ locationId: z.uuid().optional(), invite: z.boolean().default(true) }).parse(req.body);
    const loc = await ownLocation(req, body.locationId);
    const iban = body.iban ? normalizeIban(body.iban) : '';
    if (iban && !isValidIban(iban)) throw new HttpError(400, 'Neteisingas IBAN');
    const [count] = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(recipients)
      .where(and(eq(recipients.locationId, loc.id), eq(recipients.active, true)));
    if ((count?.c ?? 0) >= 20) throw new HttpError(409, 'Daugiausia 20 gavėjų');
    const [created] = await db
      .insert(recipients)
      .values({
        locationId: loc.id,
        name: body.name,
        role: body.role,
        email: body.email || null,
        iban: iban ? encryptIban(iban) : null,
        inviteToken: !iban ? randomBytes(24).toString('base64url') : null,
      })
      .returning();
    await invalidateConfirmation(db, loc.id);
    await audit(db, req, 'recipient.create', 'recipient', created!.id, { locationId: loc.id, name: body.name, withIban: !!iban });
    res.status(201).json({ recipient: { id: created!.id } });
  });

  r.patch('/recipients/:id', async (req, res) => {
    const rec = await ownRecipient(req, req.params.id);
    const body = recipientSchema.partial().parse(req.body);
    const patch: Partial<typeof recipients.$inferInsert> = {};
    if (body.name !== undefined) patch.name = body.name;
    if (body.role !== undefined) patch.role = body.role;
    if (body.email !== undefined) patch.email = body.email || null;
    if (body.iban !== undefined && body.iban !== '') {
      if (!isValidIban(body.iban)) throw new HttpError(400, 'Neteisingas IBAN');
      patch.iban = encryptIban(body.iban);
      patch.inviteToken = null;
    }
    await db.update(recipients).set(patch).where(eq(recipients.id, rec.id));
    await invalidateConfirmation(db, rec.locationId);
    await audit(db, req, 'recipient.update', 'recipient', rec.id, { fields: Object.keys(patch) });
    res.json({ ok: true });
  });

  r.delete('/recipients/:id', async (req, res) => {
    const rec = await ownRecipient(req, req.params.id);
    // Neištriname – senose išmokose lieka nuoroda į gavėją.
    await db.update(recipients).set({ active: false, inviteToken: null }).where(eq(recipients.id, rec.id));
    await invalidateConfirmation(db, rec.locationId);
    await audit(db, req, 'recipient.remove', 'recipient', rec.id, { name: rec.name });
    res.json({ ok: true });
  });

  return r;
}
