import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type pg from 'pg';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import type { Db } from './client';
import { journal, migrationFiles } from './migrations.generated';

/**
 * Pritaiko į kodą įdėtas migracijas (žr. scripts/embed-migrations.mjs).
 * Naudojama serverless aplinkoje: pirmoji užklausa po paleidimo paruošia DB.
 * Užraktas neleidžia kelioms funkcijos kopijoms migruoti vienu metu.
 */
export async function migrateEmbedded(db: Db, pool: pg.Pool) {
  const dir = mkdtempSync(path.join(tmpdir(), 'pt-migrations-'));
  mkdirSync(path.join(dir, 'meta'));
  writeFileSync(path.join(dir, 'meta/_journal.json'), JSON.stringify(journal));
  for (const [tag, sql] of Object.entries(migrationFiles)) writeFileSync(path.join(dir, `${tag}.sql`), sql);

  const client = await pool.connect();
  try {
    await client.query(`select pg_advisory_lock(hashtext('priduotitara:migrations'))`);
    await migrate(db, { migrationsFolder: dir });
  } finally {
    await client.query(`select pg_advisory_unlock(hashtext('priduotitara:migrations'))`).catch(() => {});
    client.release();
  }
}
