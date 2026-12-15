/**
 * Visas Express API kaip viena Netlify funkcija.
 * netlify.toml nukreipia /api/* → /.netlify/functions/api/*.
 *
 * Pirmoji užklausa po paleidimo pati paruošia duomenų bazę (migracijos + administratorius),
 * todėl atskiro build žingsnio nereikia. Jei trūksta nustatymų, API atsako 503 su sąrašu,
 * ko trūksta (matosi /api/health), o svetainė vis tiek veikia.
 */
import serverless from 'serverless-http';

process.env.NODE_ENV ||= 'production';

type Handler = ReturnType<typeof serverless>;
type Result = { statusCode: number; headers: Record<string, string>; body: string };

let ready: Promise<Handler> | null = null;

/** Tikriname prieš importuojant konfigūraciją – ji be DB adreso produkcijoje mestų klaidą. */
function missingConfig(): string[] {
  const missing: string[] = [];
  if (!process.env.DATABASE_URL && !process.env.NETLIFY_DATABASE_URL) {
    missing.push('Duomenų bazė: Netlify → Extensions → Neon (NETLIFY_DATABASE_URL) arba DATABASE_URL');
  }
  const key = process.env.IBAN_ENCRYPTION_KEY;
  if (!key || Buffer.from(key, 'base64').length !== 32) missing.push('IBAN_ENCRYPTION_KEY (32 baitai base64)');
  return missing;
}

const unavailable = (missing: string[]): Result => ({
  statusCode: 503,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  body: JSON.stringify({ error: 'Svetainė dar ruošiama – ši funkcija laikinai neveikia. Bandykite vėliau.', missing }),
});

async function init(): Promise<Handler> {
  // Dinaminis importas – NODE_ENV nustatomas anksčiau, nei nuskaitoma konfigūracija.
  const { default: express } = await import('express');
  const { createApp } = await import('../../apps/api/src/app');
  const { createDb } = await import('../../apps/api/src/db/client');
  const { migrateEmbedded } = await import('../../apps/api/src/db/migrate-embedded');
  const { seedAdmin } = await import('../../apps/api/src/db/admin');

  const { db, pool } = createDb();
  await migrateEmbedded(db, pool);
  if (process.env.SEED_ADMIN_PASSWORD) await seedAdmin(db);

  const app = createApp(db);
  const outer = express();
  // Priklausomai nuo to, kaip Netlify perduoda kelią, gauname /api/... arba /.netlify/functions/api/...
  outer.use((req, _res, next) => {
    if (req.url.startsWith('/.netlify/functions/api')) req.url = '/api' + req.url.slice('/.netlify/functions/api'.length);
    next();
  });
  outer.use(app);
  return serverless(outer);
}

export const handler = async (event: object, context: object) => {
  const missing = missingConfig();
  if (missing.length) return unavailable(missing);
  ready ??= init();
  try {
    const handle = await ready;
    return await handle(event, context);
  } catch (err) {
    // Nepavykęs paruošimas (pvz. DB nepasiekiama) – kitą kartą bandysime iš naujo.
    ready = null;
    console.error('API paruošimas nepavyko', err);
    return unavailable(['Nepavyko prisijungti prie duomenų bazės – patikrinkite Netlify DB būseną']);
  }
};
