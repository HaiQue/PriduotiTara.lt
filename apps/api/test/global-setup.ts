import pg from 'pg';
import { runMigrations } from '../src/db/migrate';
import { TEST_DATABASE_URL } from './db-url';

/** Prieš testus – švari schema ir migracijos. */
export default async function setup() {
  const client = new pg.Client({ connectionString: TEST_DATABASE_URL });
  await client.connect();
  await client.query('drop schema if exists public cascade; drop schema if exists drizzle cascade; create schema public;');
  await client.end();
  await runMigrations(TEST_DATABASE_URL);
}
