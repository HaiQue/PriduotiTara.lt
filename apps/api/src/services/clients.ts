import { eq } from 'drizzle-orm';
import type { BusinessStatus } from '@priduotitara/shared';
import type { Db } from '../db/client';
import { businesses, locations, users } from '../db/schema';
import { HttpError } from '../lib/http';

export interface NewBusinessAccount {
  company: string;
  type: string;
  phone?: string;
  locationName: string;
  address: string;
  contactName: string;
  email: string;
  passwordHash: string;
  status: BusinessStatus;
}

/** Sukuria verslą, jo pirmą padalinį ir vartotoją viena transakcija. */
export async function createBusinessAccount(db: Db, data: NewBusinessAccount) {
  const [exists] = await db.select({ id: users.id }).from(users).where(eq(users.email, data.email));
  if (exists) throw new HttpError(409, 'Paskyra su tokiu el. paštu jau yra. Pamiršote slaptažodį? Parašykite mums.');
  return db.transaction(async (tx) => {
    const [b] = await tx
      .insert(businesses)
      .values({ name: data.company, type: data.type, phone: data.phone ?? '', status: data.status })
      .returning();
    await tx.insert(locations).values({ businessId: b!.id, name: data.locationName, address: data.address });
    const [u] = await tx
      .insert(users)
      .values({ email: data.email, name: data.contactName, passwordHash: data.passwordHash, role: 'business', businessId: b!.id })
      .returning({ id: users.id });
    return { businessId: b!.id, userId: u!.id };
  });
}
