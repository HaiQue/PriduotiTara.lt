import pg from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import * as schema from './schema';
import { env } from '../env';

export function createDb(url = env.databaseUrl) {
  // Serverless aplinkoje kiekvienas egzempliorius laiko vos kelis ryšius.
  const pool = new pg.Pool({
    connectionString: url,
    max: env.isServerless ? 3 : 10,
    idleTimeoutMillis: env.isServerless ? 10_000 : 30_000,
  });
  return { db: drizzle(pool, { schema }), pool };
}

export type Db = ReturnType<typeof createDb>['db'];
export { schema };
