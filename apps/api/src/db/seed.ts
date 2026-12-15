import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { eq } from 'drizzle-orm';
import { depositCents } from '@priduotitara/shared';
import { createDb, type Db } from './client';
import { businesses, collectors, leads, locations, pickups, recipients, users } from './schema';
import { hashPassword } from '../lib/password';
import { encryptIban } from '../lib/crypto';
import { env } from '../env';

/** Sugeneruoja galiojantį (kontrolinė suma) lietuvišką IBAN demonstraciniams duomenims. */
function demoIban(account: string): string {
  const bban = '73000' + account.padStart(11, '0');
  const numeric = (bban + 'LT00').replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55));
  let rem = 0;
  for (const d of numeric) rem = (rem * 10 + Number(d)) % 97;
  return encryptIban(`LT${String(98 - rem).padStart(2, '0')}${bban}`);
}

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

const daysAgo = (d: number, h = 10) => {
  const t = new Date();
  t.setDate(t.getDate() - d);
  t.setHours(h, Math.floor(Math.random() * 50), 0, 0);
  return t;
};

export async function seedDemo(db: Db) {
  const [exists] = await db.select().from(businesses).where(eq(businesses.name, 'Baras „Kiemas“'));
  if (exists) return console.log('Demonstraciniai duomenys jau yra');
  const pw = await hashPassword('demo12345');

  const [tomas, ieva, lukas] = await db
    .insert(collectors)
    .values([
      { name: 'Tomas K.', phone: '+37060000001', iban: demoIban('10000000001'), area: 'Senamiestis', status: 'active', online: true },
      { name: 'Ieva P.', phone: '+37060000002', iban: demoIban('10000000002'), area: 'Naujamiestis', status: 'active', online: true },
      { name: 'Lukas M.', phone: '+37060000003', iban: demoIban('10000000003'), area: 'Senamiestis', status: 'active', online: true },
      { name: 'Paulius V.', phone: '+37060000004', area: 'Žirmūnai', status: 'pending' },
    ])
    .returning();

  async function client(
    name: string,
    type: string,
    locName: string,
    address: string,
    email: string,
    people: [string, string, string | null][],
  ) {
    const [b] = await db.insert(businesses).values({ name, type }).returning();
    const [l] = await db
      .insert(locations)
      .values({
        businessId: b!.id,
        name: locName,
        address,
        pickupNote: 'Kiemo įėjimas, prie konteinerių',
        scheduleNote: 'Pirmadieniais ir ketvirtadieniais 10:00',
      })
      .returning();
    await db.insert(users).values({ email, name: people[0]![0].split(' ')[0]!, passwordHash: pw, role: 'business', businessId: b!.id });
    await db.insert(recipients).values(
      people.map(([n, role, acc], i) => ({
        locationId: l!.id,
        name: n,
        role,
        iban: acc ? demoIban(acc) : null,
        inviteToken: acc ? null : `demo-invite-token-${i}-${l!.id.slice(0, 8)}`,
        createdAt: new Date(Date.now() - (10 - i) * 1000),
      })),
    );
    return l!;
  }

  const kiemas = await client('Baras „Kiemas“', 'Baras', 'Pilies g.', 'Pilies g. 10, Vilnius', 'baras@demo.lt', [
    ['Rūta Jankauskienė', 'Administratorė', '20000004821'],
    ['Darius Petrauskas', 'Barmenas', '20000001307'],
    ['Eglė Vaitkutė', 'Padavėja', '20000009054'],
    ['Karolis Stankus', 'Padavėjas', '20000006612'],
  ]);
  const rytas = await client('Kavinė „Rytas“', 'Kavinė', 'Gedimino pr.', 'Gedimino pr. 20, Vilnius', 'kavine@demo.lt', [
    ['Asta Mockutė', 'Vadovė', '30000000001'],
    ['Jonas Kazlauskas', 'Baristas', '30000000002'],
  ]);
  const azuolas = await client('Restoranas „Ąžuolas“', 'Restoranas', 'Užupis', 'Užupio g. 5, Vilnius', 'restoranas@demo.lt', [
    ['Greta Žukauskaitė', 'Vadovė', '40000000001'],
    ['Mindaugas Urbonas', 'Virtuvės šefas', null],
  ]);

  const delivered = (locationId: string, collectorId: string, units: number, d: number) => {
    const at = daysAgo(d);
    return {
      locationId,
      collectorId,
      bags: '4-6',
      status: 'delivered' as const,
      units,
      depositCents: depositCents(units),
      createdAt: at,
      assignedAt: at,
      pickedUpAt: at,
      deliveredAt: at,
    };
  };
  // Pristatymai tik einamajame mėnesyje (iki šiandien).
  const today = new Date().getDate();
  const d = (n: number) => Math.min(n, today - 1);
  await db.insert(pickups).values([
    delivered(kiemas.id, lukas!.id, 224, d(14)),
    delivered(kiemas.id, ieva!.id, 318, d(11)),
    delivered(kiemas.id, tomas!.id, 286, d(7)),
    delivered(kiemas.id, lukas!.id, 412, d(4)),
    delivered(rytas.id, ieva!.id, 410, d(9)),
    delivered(rytas.id, tomas!.id, 450, d(3)),
    delivered(azuolas.id, lukas!.id, 1260, d(8)),
    delivered(azuolas.id, tomas!.id, 1000, d(2)),
    {
      locationId: kiemas.id,
      bags: '4-6',
      window: 'asap' as const,
      status: 'picked_up' as const,
      collectorId: tomas!.id,
      assignedAt: new Date(),
      pickedUpAt: new Date(),
    },
    {
      locationId: rytas.id,
      bags: '1-3',
      window: 'asap' as const,
      status: 'en_route' as const,
      collectorId: ieva!.id,
      assignedAt: new Date(),
    },
    { locationId: azuolas.id, bags: '7-10', window: 'today_evening' as const, status: 'pending' as const },
  ]);

  await db.insert(leads).values({
    company: 'Bistro „Senamiestis“',
    contact: 'Laura',
    phone: '+37061111111',
    email: 'bistro@demo.lt',
    businessType: 'Restoranas',
    volume: '5–15 maišų',
    address: 'Didžioji g. 1, Vilnius',
  });
  console.log('Sukurti demonstraciniai duomenys (slaptažodis visiems klientams: demo12345)');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const { db, pool } = createDb();
  (async () => {
    await seedAdmin(db);
    if (process.argv.includes('--demo')) await seedDemo(db);
    await pool.end();
  })().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
