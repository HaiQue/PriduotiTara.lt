import { and, eq, inArray, sql } from 'drizzle-orm';
import { shares, splitAmount, isValidIban, SplitError, type SplitMode } from '@priduotitara/shared';
import { maskStored } from '../lib/crypto';
import type { Db } from '../db/client';
import { businesses, collectors, locations, payouts, pickups, recipients, splitConfirmations } from '../db/schema';
import { inPeriod } from './period';
import { HttpError } from '../lib/http';

export interface Earnings {
  units: number;
  depositCents: number;
  pickupCount: number;
}

export async function earningsByLocation(db: Db, period: string, locationId?: string) {
  const rows = await db
    .select({
      locationId: pickups.locationId,
      units: sql<number>`coalesce(sum(${pickups.units}), 0)::int`,
      depositCents: sql<number>`coalesce(sum(${pickups.depositCents}), 0)::int`,
      pickupCount: sql<number>`count(*)::int`,
    })
    .from(pickups)
    .where(
      and(
        eq(pickups.status, 'delivered'),
        inPeriod(pickups.deliveredAt, period),
        locationId ? eq(pickups.locationId, locationId) : undefined,
      ),
    )
    .groupBy(pickups.locationId);
  return new Map(rows.map((r) => [r.locationId, r as Earnings & { locationId: string }]));
}

export async function earningsByCollector(db: Db, period: string) {
  const rows = await db
    .select({
      collectorId: pickups.collectorId,
      units: sql<number>`coalesce(sum(${pickups.units}), 0)::int`,
      depositCents: sql<number>`coalesce(sum(${pickups.depositCents}), 0)::int`,
      pickupCount: sql<number>`count(*)::int`,
    })
    .from(pickups)
    .where(and(eq(pickups.status, 'delivered'), inPeriod(pickups.deliveredAt, period)))
    .groupBy(pickups.collectorId);
  return new Map(rows.filter((r) => r.collectorId).map((r) => [r.collectorId!, r]));
}

type RecipientRow = typeof recipients.$inferSelect;

export interface SplitPreviewLine {
  recipientId: string;
  name: string;
  role: string;
  ibanMasked: string | null;
  hasIban: boolean;
  pct: number;
  cents: number;
}

/** Padalina sumą pagal padalinio nustatymus. Grąžina klaidą tekstu, jei padalinti negalima. */
export function previewSplit(
  amountCents: number,
  list: RecipientRow[],
  mode: SplitMode,
): { lines: SplitPreviewLine[]; error: string | null } {
  const active = list.filter((r) => r.active);
  if (active.length === 0) return { lines: [], error: 'Nėra gavėjų' };
  let split;
  let error: string | null = null;
  try {
    split = splitAmount(
      amountCents,
      active.map((r) => ({ id: r.id, pct: r.pct })),
      mode,
    );
  } catch (e) {
    if (!(e instanceof SplitError)) throw e;
    error = e.message;
    split = active.map((r) => ({ id: r.id, pct: r.pct, cents: 0 }));
  }
  const lines = active.map((r, i) => ({
    recipientId: r.id,
    name: r.name,
    role: r.role,
    ibanMasked: maskStored(r.iban),
    hasIban: !!r.iban,
    pct: split[i]!.pct,
    cents: split[i]!.cents,
  }));
  const missing = lines.filter((l) => !l.hasIban).length;
  if (!error && missing > 0) error = `Trūksta ${missing} gavėjo IBAN`;
  return { lines, error };
}

export type GroupStatus = 'paid' | 'exported' | 'ready' | 'waiting_client' | 'empty';

export async function clientPayoutGroups(db: Db, period: string) {
  const earnings = await earningsByLocation(db, period);
  const existing = await db
    .select()
    .from(payouts)
    .where(and(eq(payouts.period, period), eq(payouts.kind, 'client')));
  const locIds = [...new Set([...earnings.keys(), ...existing.map((p) => p.locationId!).filter(Boolean)])];
  if (locIds.length === 0) return [];
  const locs = await db
    .select({ id: locations.id, name: locations.name, splitMode: locations.splitMode, businessName: businesses.name })
    .from(locations)
    .innerJoin(businesses, eq(businesses.id, locations.businessId))
    .where(inArray(locations.id, locIds));
  const recs = await db.select().from(recipients).where(inArray(recipients.locationId, locIds));
  const confs = await db
    .select()
    .from(splitConfirmations)
    .where(and(eq(splitConfirmations.period, period), inArray(splitConfirmations.locationId, locIds)));

  return locs
    .map((loc) => {
      const e = earnings.get(loc.id) ?? { units: 0, depositCents: 0, pickupCount: 0 };
      const { collectorCents, clientCents } = shares(e.depositCents);
      const rows = existing.filter((p) => p.locationId === loc.id);
      const materializedCents = rows.reduce((s, p) => s + p.amountCents, 0);
      const outstandingCents = Math.max(0, clientCents - materializedCents);
      const confirmed = confs.some((c) => c.locationId === loc.id);
      const preview = previewSplit(
        outstandingCents,
        recs.filter((r) => r.locationId === loc.id),
        loc.splitMode,
      );
      let status: GroupStatus;
      if (outstandingCents === 0) status = rows.length === 0 ? 'empty' : rows.every((r) => r.status === 'paid') ? 'paid' : 'exported';
      else status = confirmed && !preview.error ? 'ready' : 'waiting_client';
      return {
        locationId: loc.id,
        businessName: loc.businessName,
        locationName: loc.name,
        ...e,
        collectorCents,
        clientCents,
        outstandingCents,
        confirmed,
        status,
        problem: !confirmed ? 'Klientas dar nepatvirtino pasidalijimo' : preview.error,
        preview: outstandingCents > 0 ? preview.lines : [],
        payouts: rows.map((p) => ({
          id: p.id,
          name: p.name,
          ibanMasked: maskStored(p.iban)!,
          pct: p.pct,
          amountCents: p.amountCents,
          status: p.status,
          paidAt: p.paidAt,
        })),
      };
    })
    .filter((g) => g.status !== 'empty')
    .sort((a, b) => a.businessName.localeCompare(b.businessName, 'lt'));
}

export async function collectorPayoutGroups(db: Db, period: string) {
  const earnings = await earningsByCollector(db, period);
  const existing = await db
    .select()
    .from(payouts)
    .where(and(eq(payouts.period, period), eq(payouts.kind, 'collector')));
  const ids = [...new Set([...earnings.keys(), ...existing.map((p) => p.collectorId!).filter(Boolean)])];
  if (ids.length === 0) return [];
  const cols = await db.select().from(collectors).where(inArray(collectors.id, ids));
  return cols
    .map((c) => {
      const e = earnings.get(c.id) ?? { units: 0, depositCents: 0, pickupCount: 0 };
      const earnedCents = shares(e.depositCents).collectorCents;
      const rows = existing.filter((p) => p.collectorId === c.id);
      const outstandingCents = Math.max(0, earnedCents - rows.reduce((s, p) => s + p.amountCents, 0));
      const status: GroupStatus =
        outstandingCents > 0 ? (c.iban ? 'ready' : 'waiting_client') : rows.every((r) => r.status === 'paid') ? 'paid' : 'exported';
      return {
        collectorId: c.id,
        name: c.name,
        ibanMasked: maskStored(c.iban),
        units: e.units,
        pickupCount: e.pickupCount,
        earnedCents,
        outstandingCents,
        status,
        problem: outstandingCents > 0 && !c.iban ? 'Trūksta IBAN' : null,
        payouts: rows.map((p) => ({ id: p.id, amountCents: p.amountCents, status: p.status, paidAt: p.paidAt })),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'lt'));
}

export interface GroupSelection {
  locationIds: string[];
  collectorIds: string[];
}

/**
 * Sukuria „pending“ išmokų eilutes likusiai (dar neišmokėtai) sumai.
 * Grupės, kurių negalima išmokėti (nepatvirtinta, trūksta IBAN), praleidžiamos.
 */
export async function materialize(db: Db, period: string, sel: GroupSelection) {
  const skipped: { id: string; reason: string }[] = [];
  await db.transaction(async (tx) => {
    const t = tx as unknown as Db;
    // Vienu metu tik vienas išmokų paruošimas tam pačiam laikotarpiui – kad nesusidarytų dublikatų.
    await t.execute(sql`select pg_advisory_xact_lock(hashtext(${'payouts:' + period}))`);
    if (sel.locationIds.length) {
      const groups = await clientPayoutGroups(t, period);
      for (const id of sel.locationIds) {
        const g = groups.find((x) => x.locationId === id);
        if (!g || g.outstandingCents === 0) continue;
        if (g.status !== 'ready') {
          skipped.push({ id, reason: g.problem ?? 'Neparuošta' });
          continue;
        }
        const recs = await t
          .select()
          .from(recipients)
          .where(and(eq(recipients.locationId, id), eq(recipients.active, true)));
        const byId = new Map(recs.map((r) => [r.id, r]));
        const values = g.preview
          .filter((l) => l.cents > 0)
          .map((l) => {
            const r = byId.get(l.recipientId)!;
            return {
              period,
              kind: 'client' as const,
              locationId: id,
              recipientId: r.id,
              name: r.name,
              iban: r.iban!,
              pct: l.pct,
              amountCents: l.cents,
            };
          });
        if (values.length) await t.insert(payouts).values(values);
      }
    }
    if (sel.collectorIds.length) {
      const groups = await collectorPayoutGroups(t, period);
      const cols = await t.select().from(collectors).where(inArray(collectors.id, sel.collectorIds));
      for (const id of sel.collectorIds) {
        const g = groups.find((x) => x.collectorId === id);
        const c = cols.find((x) => x.id === id);
        if (!g || !c || g.outstandingCents === 0) continue;
        if (!c.iban) {
          skipped.push({ id, reason: 'Trūksta IBAN' });
          continue;
        }
        await t
          .insert(payouts)
          .values({ period, kind: 'collector', collectorId: id, name: c.name, iban: c.iban, amountCents: g.outstandingCents });
      }
    }
  });
  return { skipped };
}

export async function pendingPayouts(db: Db, period: string, sel: GroupSelection) {
  const conds = [];
  if (sel.locationIds.length) conds.push(inArray(payouts.locationId, sel.locationIds));
  if (sel.collectorIds.length) conds.push(inArray(payouts.collectorId, sel.collectorIds));
  if (conds.length === 0) return [];
  return db
    .select()
    .from(payouts)
    .where(
      and(eq(payouts.period, period), eq(payouts.status, 'pending'), conds.length === 1 ? conds[0] : sql`(${conds[0]} or ${conds[1]})`),
    );
}

export function assertIbanOrThrow(iban: string) {
  if (!isValidIban(iban)) throw new HttpError(400, 'Neteisingas IBAN');
}
