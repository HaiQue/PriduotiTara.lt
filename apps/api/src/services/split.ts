import { and, eq } from 'drizzle-orm';
import type { Db } from '../db/client';
import { splitConfirmations } from '../db/schema';
import { currentPeriod } from './period';

/** Pasikeitus gavėjams ar dalims, einamojo laikotarpio patvirtinimas panaikinamas. */
export async function invalidateConfirmation(db: Db, locationId: string) {
  await db
    .delete(splitConfirmations)
    .where(and(eq(splitConfirmations.locationId, locationId), eq(splitConfirmations.period, currentPeriod())));
}
