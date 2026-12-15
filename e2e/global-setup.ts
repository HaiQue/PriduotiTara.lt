import { execSync } from 'node:child_process';
import pg from 'pg';

const E2E_DB = process.env.E2E_DATABASE_URL ?? 'postgres://priduotitara:priduotitara@localhost:5432/priduotitara_e2e';

/** Švari DB, migracijos ir administratorius. */
export default async function globalSetup() {
  const client = new pg.Client({ connectionString: E2E_DB });
  await client.connect();
  await client.query('drop schema if exists public cascade; drop schema if exists drizzle cascade; create schema public;');
  await client.end();
  const env = { ...process.env, DATABASE_URL: E2E_DB, SEED_ADMIN_EMAIL: 'admin@e2e.lt', SEED_ADMIN_PASSWORD: 'admin-e2e-pass' };
  execSync('npm run db:migrate && npm run db:seed', { env, stdio: 'inherit' });
}
