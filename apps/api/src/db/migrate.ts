import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { createDb } from './client';

export async function runMigrations(url?: string) {
  const here = path.dirname(fileURLToPath(import.meta.url));
  // Veikia ir iš src/db (tsx), ir iš dist (sukompiliuota).
  const candidates = [path.resolve(here, '../../drizzle'), path.resolve(here, '../drizzle')];
  const { existsSync } = await import('node:fs');
  const migrationsFolder = candidates.find((p) => existsSync(path.join(p, 'meta')));
  if (!migrationsFolder) throw new Error('Nerastas drizzle migracijų aplankas');
  const { db, pool } = createDb(url);
  await migrate(db, { migrationsFolder });
  await pool.end();
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  runMigrations()
    .then(() => console.log('Migracijos pritaikytos'))
    .catch((e) => {
      console.error(e);
      process.exit(1);
    });
}
