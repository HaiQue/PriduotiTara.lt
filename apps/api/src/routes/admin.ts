import { Router } from 'express';
import { z } from 'zod';
import { and, asc, desc, eq, gte, inArray, sql } from 'drizzle-orm';
import { ACTIVE_PICKUP_STATUSES, depositCents, isValidIban } from '@priduotitara/shared';
import { decryptIban, encryptIban, maskStored } from '../lib/crypto';
import { audit } from '../lib/audit';
import type { Db } from '../db/client';
import { businesses, collectors, leads, locations, payouts, pickups, sessions, users } from '../db/schema';
import { requireRole } from '../auth';
import { HttpError, notFound } from '../lib/http';
import { generateTempPassword, hashPassword } from '../lib/password';
import { buildPain001 } from '../lib/sepa';
import { env } from '../env';
import { TIMEZONE, currentPeriod, inPeriod, isPeriod } from '../services/period';
import { createBusinessAccount } from '../services/clients';
import { clientPayoutGroups, collectorPayoutGroups, materialize, pendingPayouts } from '../services/payouts';

const idParam = z.uuid();

export function adminRoutes(db: Db) {
  const r = Router();
  r.use(requireRole('admin'));

  const pickupSelect = {
    id: pickups.id,
    number: pickups.number,
    status: pickups.status,
    bags: pickups.bags,
    window: pickups.window,
    scheduledAt: pickups.scheduledAt,
    note: pickups.note,
    createdAt: pickups.createdAt,
    deliveredAt: pickups.deliveredAt,
    units: pickups.units,
    depositCents: pickups.depositCents,
    receiptNo: pickups.receiptNo,
    collectorId: pickups.collectorId,
    collectorName: collectors.name,
    locationId: locations.id,
    locationName: locations.name,
    address: locations.address,
    pickupNote: locations.pickupNote,
    businessName: businesses.name,
    businessType: businesses.type,
  };
  const pickupQuery = () =>
    db
      .select(pickupSelect)
      .from(pickups)
      .innerJoin(locations, eq(locations.id, pickups.locationId))
      .innerJoin(businesses, eq(businesses.id, locations.businessId))
      .leftJoin(collectors, eq(collectors.id, pickups.collectorId));

  const todayStart = sql`(date_trunc('day', now() at time zone ${TIMEZONE}) at time zone ${TIMEZONE})`;

  r.get('/dashboard', async (_req, res) => {
    const period = currentPeriod();
    const active = await pickupQuery().where(inArray(pickups.status, ACTIVE_PICKUP_STATUSES)).orderBy(asc(pickups.createdAt));
    const doneToday = await pickupQuery()
      .where(and(eq(pickups.status, 'delivered'), gte(pickups.deliveredAt, todayStart)))
      .orderBy(desc(pickups.deliveredAt))
      .limit(10);
    const [today] = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(pickups)
      .where(gte(pickups.createdAt, todayStart));
    const [month] = await db
      .select({
        units: sql<number>`coalesce(sum(${pickups.units}),0)::int`,
        cents: sql<number>`coalesce(sum(${pickups.depositCents}),0)::int`,
      })
      .from(pickups)
      .where(and(eq(pickups.status, 'delivered'), inPeriod(pickups.deliveredAt, period)));
    const cols = await db.select().from(collectors).orderBy(asc(collectors.name));
    const busyIds = new Set(active.filter((p) => p.collectorId).map((p) => p.collectorId));
    const [newLeads] = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(leads)
      .where(eq(leads.status, 'new'));
    const [pendingClients] = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(businesses)
      .where(eq(businesses.status, 'pending'));
    const groups = await clientPayoutGroups(db, period);
    const colGroups = await collectorPayoutGroups(db, period);
    const ready = groups.filter((g) => g.status === 'ready');
    const readyCols = colGroups.filter((g) => g.status === 'ready');

    res.json({
      period,
      kpis: {
        todayPickups: today?.c ?? 0,
        activeCount: active.length,
        deliveredToday: doneToday.length,
        collectorsOnline: cols.filter((c) => c.online && c.status === 'active').length,
        collectorsTotal: cols.filter((c) => c.status === 'active').length,
        collectorsFree: cols.filter((c) => c.online && c.status === 'active' && !busyIds.has(c.id)).length,
        monthUnits: month?.units ?? 0,
        monthDepositCents: month?.cents ?? 0,
        readyPayoutCents: ready.reduce((s, g) => s + g.outstandingCents, 0) + readyCols.reduce((s, g) => s + g.outstandingCents, 0),
        readyPayoutClients: ready.length,
      },
      active,
      doneToday,
      actions: {
        newLeads: newLeads?.c ?? 0,
        pendingClients: pendingClients?.c ?? 0,
        readyPayouts: ready.length + readyCols.length,
        pendingCollectors: cols.filter((c) => c.status === 'pending').length,
      },
      collectors: cols
        .filter((c) => c.status === 'active')
        .map((c) => {
          const job = active.find((p) => p.collectorId === c.id);
          return {
            id: c.id,
            name: c.name,
            area: c.area,
            online: c.online,
            busy: !!job,
            jobNumber: job?.number ?? null,
            jobStatus: job?.status ?? null,
          };
        }),
    });
  });

  // ---- Užsakymai ----

  r.get('/pickups', async (req, res) => {
    const scope = req.query.scope === 'all' ? 'all' : 'active';
    const rows = await pickupQuery()
      .where(scope === 'active' ? inArray(pickups.status, ACTIVE_PICKUP_STATUSES) : undefined)
      .orderBy(desc(pickups.createdAt))
      .limit(300);
    res.json({ pickups: rows });
  });

  async function getPickup(id: string) {
    const parsed = idParam.safeParse(id);
    if (!parsed.success) throw notFound('Užsakymas nerastas');
    const [p] = await db.select().from(pickups).where(eq(pickups.id, parsed.data));
    if (!p) throw notFound('Užsakymas nerastas');
    return p;
  }

  r.post('/pickups/:id/assign', async (req, res) => {
    const p = await getPickup(req.params.id);
    const { collectorId } = z.object({ collectorId: z.uuid() }).parse(req.body);
    if (!['pending', 'assigned', 'en_route'].includes(p.status)) throw new HttpError(409, 'Užsakymo priskirti nebegalima');
    const [c] = await db.select().from(collectors).where(eq(collectors.id, collectorId));
    if (!c || c.status !== 'active') throw new HttpError(400, 'Surinkėjas neaktyvus');
    await db.update(pickups).set({ collectorId, status: 'assigned', assignedAt: new Date() }).where(eq(pickups.id, p.id));
    res.json({ ok: true });
  });

  r.post('/pickups/:id/status', async (req, res) => {
    const p = await getPickup(req.params.id);
    const { status } = z.object({ status: z.enum(['en_route', 'picked_up']) }).parse(req.body);
    if (!p.collectorId) throw new HttpError(409, 'Pirma priskirkite surinkėją');
    const allowed: Record<string, string[]> = { en_route: ['assigned'], picked_up: ['assigned', 'en_route'] };
    if (!allowed[status]!.includes(p.status)) throw new HttpError(409, 'Netinkama būsenos seka');
    await db
      .update(pickups)
      .set({ status, ...(status === 'picked_up' ? { pickedUpAt: new Date() } : {}) })
      .where(eq(pickups.id, p.id));
    res.json({ ok: true });
  });

  r.post('/pickups/:id/deliver', async (req, res) => {
    const p = await getPickup(req.params.id);
    const { units, receiptNo } = z
      .object({ units: z.number().int().min(1).max(100000), receiptNo: z.string().trim().max(60).optional() })
      .parse(req.body);
    if (!p.collectorId) throw new HttpError(409, 'Pirma priskirkite surinkėją');
    if (!['assigned', 'en_route', 'picked_up'].includes(p.status)) throw new HttpError(409, 'Netinkama būsenos seka');
    await db
      .update(pickups)
      .set({
        status: 'delivered',
        units,
        depositCents: depositCents(units),
        receiptNo: receiptNo || null,
        deliveredAt: new Date(),
        pickedUpAt: p.pickedUpAt ?? new Date(),
      })
      .where(eq(pickups.id, p.id));
    await audit(db, req, 'pickup.deliver', 'pickup', p.id, { units, receiptNo });
    res.json({ ok: true });
  });

  r.post('/pickups/:id/cancel', async (req, res) => {
    const p = await getPickup(req.params.id);
    if (p.status === 'delivered') throw new HttpError(409, 'Priduoto užsakymo atšaukti negalima');
    await db.update(pickups).set({ status: 'cancelled', cancelledAt: new Date() }).where(eq(pickups.id, p.id));
    await audit(db, req, 'pickup.cancel', 'pickup', p.id);
    res.json({ ok: true });
  });

  // ---- Surinkėjai ----

  const collectorSchema = z.object({
    name: z.string().trim().min(2, 'Įveskite vardą').max(120),
    phone: z.string().trim().max(40).default(''),
    email: z.union([z.email('Neteisingas el. paštas'), z.literal('')]).optional(),
    iban: z.string().optional(),
    area: z.string().trim().max(80).default(''),
    status: z.enum(['pending', 'active', 'inactive']).optional(),
    online: z.boolean().optional(),
  });

  const collectorOut = (c: typeof collectors.$inferSelect) => ({
    id: c.id,
    name: c.name,
    phone: c.phone,
    email: c.email,
    area: c.area,
    status: c.status,
    online: c.online,
    ibanMasked: maskStored(c.iban),
    createdAt: c.createdAt,
  });

  r.get('/collectors', async (_req, res) => {
    const period = currentPeriod();
    const rows = await db.select().from(collectors).orderBy(asc(collectors.name));
    const stats = await db
      .select({ id: pickups.collectorId, n: sql<number>`count(*)::int`, units: sql<number>`coalesce(sum(${pickups.units}),0)::int` })
      .from(pickups)
      .where(and(eq(pickups.status, 'delivered'), inPeriod(pickups.deliveredAt, period)))
      .groupBy(pickups.collectorId);
    res.json({ collectors: rows.map((c) => ({ ...collectorOut(c), month: stats.find((s) => s.id === c.id) ?? { n: 0, units: 0 } })) });
  });

  r.post('/collectors', async (req, res) => {
    const body = collectorSchema.parse(req.body);
    if (body.iban && !isValidIban(body.iban)) throw new HttpError(400, 'Neteisingas IBAN');
    const [c] = await db
      .insert(collectors)
      .values({ ...body, email: body.email || null, iban: body.iban ? encryptIban(body.iban) : null, status: body.status ?? 'pending' })
      .returning();
    res.status(201).json({ collector: collectorOut(c!) });
  });

  r.patch('/collectors/:id', async (req, res) => {
    const id = idParam.parse(req.params.id);
    const body = collectorSchema.partial().parse(req.body);
    const patch: Partial<typeof collectors.$inferInsert> = { ...body, email: body.email === undefined ? undefined : body.email || null };
    if (body.iban !== undefined) {
      if (body.iban === '') delete patch.iban;
      else if (!isValidIban(body.iban)) throw new HttpError(400, 'Neteisingas IBAN');
      else patch.iban = encryptIban(body.iban);
    }
    const [c] = await db.update(collectors).set(patch).where(eq(collectors.id, id)).returning();
    if (!c) throw notFound();
    await audit(db, req, 'collector.update', 'collector', id, {
      fields: Object.keys(patch).filter((k) => patch[k as keyof typeof patch] !== undefined),
    });
    res.json({ collector: collectorOut(c) });
  });

  // ---- Klientai ir paraiškos ----

  r.get('/clients', async (_req, res) => {
    const period = currentPeriod();
    const rows = await db
      .select({
        businessId: businesses.id,
        businessName: businesses.name,
        type: businesses.type,
        phone: businesses.phone,
        status: businesses.status,
        createdAt: businesses.createdAt,
        locationId: locations.id,
        locationName: locations.name,
        address: locations.address,
      })
      .from(businesses)
      .leftJoin(locations, eq(locations.businessId, businesses.id))
      .orderBy(asc(businesses.name));
    const us = await db
      .select({ businessId: users.businessId, email: users.email, name: users.name })
      .from(users)
      .where(eq(users.role, 'business'));
    const stats = await db
      .select({ locationId: pickups.locationId, n: sql<number>`count(*)::int`, units: sql<number>`coalesce(sum(${pickups.units}),0)::int` })
      .from(pickups)
      .where(and(eq(pickups.status, 'delivered'), inPeriod(pickups.deliveredAt, period)))
      .groupBy(pickups.locationId);
    const map = new Map<
      string,
      {
        id: string;
        name: string;
        type: string;
        phone: string;
        status: string;
        createdAt: Date;
        users: { email: string; name: string }[];
        locations: unknown[];
      }
    >();
    for (const row of rows) {
      if (!map.has(row.businessId)) {
        map.set(row.businessId, {
          id: row.businessId,
          name: row.businessName,
          type: row.type,
          phone: row.phone,
          status: row.status,
          createdAt: row.createdAt,
          users: us.filter((u) => u.businessId === row.businessId).map(({ email, name }) => ({ email, name })),
          locations: [],
        });
      }
      if (row.locationId) {
        const s = stats.find((x) => x.locationId === row.locationId);
        map.get(row.businessId)!.locations.push({
          id: row.locationId,
          name: row.locationName,
          address: row.address,
          monthPickups: s?.n ?? 0,
          monthUnits: s?.units ?? 0,
        });
      }
    }
    // Laukiantys patvirtinimo – viršuje.
    const clients = [...map.values()].sort((a, b) => (a.status === b.status ? 0 : a.status === 'pending' ? -1 : 1));
    res.json({ clients });
  });

  r.post('/clients/:id/activate', async (req, res) => {
    const id = idParam.parse(req.params.id);
    const [b] = await db.update(businesses).set({ status: 'active' }).where(eq(businesses.id, id)).returning({ id: businesses.id });
    if (!b) throw notFound();
    await audit(db, req, 'business.activate', 'business', id);
    res.json({ ok: true });
  });

  /** Kol nėra el. laiškų – administratorius sugeneruoja laikiną slaptažodį ir perduoda klientui. */
  r.post('/clients/:id/reset-password', async (req, res) => {
    const id = idParam.parse(req.params.id);
    const [user] = await db
      .select({ id: users.id, email: users.email })
      .from(users)
      .where(and(eq(users.businessId, id), eq(users.role, 'business')))
      .orderBy(asc(users.createdAt))
      .limit(1);
    if (!user) throw notFound('Kliento vartotojas nerastas');
    const tempPassword = generateTempPassword();
    await db
      .update(users)
      .set({ passwordHash: await hashPassword(tempPassword) })
      .where(eq(users.id, user.id));
    await db.delete(sessions).where(eq(sessions.userId, user.id));
    await audit(db, req, 'user.reset_password', 'user', user.id);
    res.json({ email: user.email, tempPassword });
  });

  const newClientSchema = z.object({
    company: z.string().trim().min(2).max(120),
    type: z.string().trim().max(40).default('Kita'),
    locationName: z.string().trim().min(1).max(120),
    address: z.string().trim().max(200).default(''),
    contactName: z.string().trim().min(2).max(120),
    email: z.email('Neteisingas el. paštas').trim().toLowerCase(),
  });

  async function createClient(data: z.infer<typeof newClientSchema>) {
    const tempPassword = generateTempPassword();
    const { businessId } = await createBusinessAccount(db, {
      ...data,
      passwordHash: await hashPassword(tempPassword),
      status: 'active',
    });
    return { businessId, email: data.email, tempPassword };
  }

  r.post('/clients', async (req, res) => {
    const result = await createClient(newClientSchema.parse(req.body));
    await audit(db, req, 'client.create', 'business', result.businessId, { email: result.email });
    res.status(201).json(result);
  });

  r.get('/leads', async (_req, res) => {
    res.json({ leads: await db.select().from(leads).orderBy(desc(leads.createdAt)).limit(200) });
  });

  r.post('/leads/:id/approve', async (req, res) => {
    const id = idParam.parse(req.params.id);
    const [lead] = await db.select().from(leads).where(eq(leads.id, id));
    if (!lead) throw notFound();
    if (lead.status !== 'new') throw new HttpError(409, 'Paraiška jau apdorota');
    const body = z
      .object({ locationName: z.string().trim().min(1).max(120), address: z.string().trim().max(200).default('') })
      .parse(req.body);
    const result = await createClient({
      company: lead.company,
      type: lead.businessType,
      locationName: body.locationName,
      address: body.address || lead.address,
      contactName: lead.contact,
      email: lead.email,
    });
    await db.update(leads).set({ status: 'approved' }).where(eq(leads.id, id));
    await audit(db, req, 'lead.approve', 'lead', id, { businessId: result.businessId, email: result.email });
    res.json(result);
  });

  r.post('/leads/:id/reject', async (req, res) => {
    const id = idParam.parse(req.params.id);
    await db.update(leads).set({ status: 'rejected' }).where(eq(leads.id, id));
    res.json({ ok: true });
  });

  // ---- Išmokos ----

  r.get('/payouts', async (req, res) => {
    const period = isPeriod(req.query.period) ? req.query.period : currentPeriod();
    const clients = await clientPayoutGroups(db, period);
    const cols = await collectorPayoutGroups(db, period);
    const [paid] = await db
      .select({ c: sql<number>`coalesce(sum(${payouts.amountCents}),0)::int` })
      .from(payouts)
      .where(and(eq(payouts.period, period), eq(payouts.status, 'paid')));
    const [exported] = await db
      .select({ c: sql<number>`coalesce(sum(${payouts.amountCents}),0)::int` })
      .from(payouts)
      .where(and(eq(payouts.period, period), eq(payouts.status, 'pending')));
    res.json({
      period,
      debtorConfigured: !!env.payoutDebtorIban,
      clients,
      collectors: cols,
      summary: {
        readyCents:
          clients.filter((g) => g.status === 'ready').reduce((s, g) => s + g.outstandingCents, 0) +
          cols.filter((g) => g.status === 'ready').reduce((s, g) => s + g.outstandingCents, 0),
        waitingCents: clients.filter((g) => g.status === 'waiting_client').reduce((s, g) => s + g.outstandingCents, 0),
        exportedCents: exported?.c ?? 0,
        paidCents: paid?.c ?? 0,
      },
    });
  });

  const selectionSchema = z.object({
    period: z.string().refine(isPeriod, 'Neteisingas laikotarpis'),
    locationIds: z.array(z.uuid()).default([]),
    collectorIds: z.array(z.uuid()).default([]),
  });

  r.post('/payouts/export', async (req, res) => {
    const sel = selectionSchema.parse(req.body);
    if (!env.payoutDebtorIban) throw new HttpError(400, 'Nenurodytas jūsų įmonės IBAN (PAYOUT_DEBTOR_IBAN)');
    const { skipped } = await materialize(db, sel.period, sel);
    const rows = await pendingPayouts(db, sel.period, sel);
    if (rows.length === 0) throw new HttpError(400, skipped[0]?.reason ?? 'Nėra ką eksportuoti');
    const xml = buildPain001(
      { name: env.payoutDebtorName, iban: env.payoutDebtorIban, bic: env.payoutDebtorBic || undefined },
      rows.map((p) => ({
        id: p.id,
        name: p.name,
        iban: decryptIban(p.iban),
        amountCents: p.amountCents,
        remittance: `PriduotiTara ismoka ${p.period}`,
      })),
    );
    await audit(db, req, 'payouts.export', 'period', sel.period, {
      count: rows.length,
      cents: rows.reduce((s, p) => s + p.amountCents, 0),
      ids: rows.map((p) => p.id),
    });
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="priduotitara-ismokos-${sel.period}.xml"`);
    res.setHeader('X-Skipped', String(skipped.length));
    res.send(xml);
  });

  r.post('/payouts/mark-paid', async (req, res) => {
    const sel = selectionSchema.parse(req.body);
    const { skipped } = await materialize(db, sel.period, sel);
    const rows = await pendingPayouts(db, sel.period, sel);
    if (rows.length) {
      await db
        .update(payouts)
        .set({ status: 'paid', paidAt: new Date(), paidBy: req.user!.id })
        .where(
          inArray(
            payouts.id,
            rows.map((p) => p.id),
          ),
        );
      await audit(db, req, 'payouts.mark_paid', 'period', sel.period, {
        count: rows.length,
        cents: rows.reduce((s, p) => s + p.amountCents, 0),
        ids: rows.map((p) => p.id),
      });
    }
    res.json({ paid: rows.length, skipped });
  });

  return r;
}
