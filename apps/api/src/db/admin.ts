import { eq } from 'drizzle-orm';
import type { Db } from './client';
import { users } from './schema';
import { hashPassword } from '../lib/password';
import { env } from '../env';

/** Sukuria administratorių iš SEED_ADMIN_* kintamųjų, jei jo dar nėra. */
export async function seedAdmin(db: Db) {
  const email = (process.env.SEED_ADMIN_EMAIL ?? 'admin@priduotitara.lt').toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD ?? (env.isProd ? '' : 'admin12345');
  if (!password) throw new Error('Produkcijoje nurodykite SEED_ADMIN_PASSWORD');
  const [exists] = await db.select().from(users).where(eq(users.email, email));
  if (exists) return console.log(`Administratorius ${email} jau yra`);
  await db
    .insert(users)
    .values({ email, name: process.env.SEED_ADMIN_NAME ?? 'Mantas', passwordHash: await hashPassword(password), role: 'admin' });
  console.log(`Sukurtas administratorius ${email}`);
}
