import request from 'supertest';
import { createApp } from '../src/app';
import { createDb } from '../src/db/client';
import { users } from '../src/db/schema';
import { hashPassword } from '../src/lib/password';
import { TEST_DATABASE_URL } from './db-url';

export const { db, pool } = createDb(TEST_DATABASE_URL);
export const app = createApp(db);

/** Galiojantys testiniai IBAN (kontrolinė suma teisinga). */
export const IBANS = ['LT121000011101001000', 'LT601010012345678901', 'LT647044001231465456'];

export async function truncateAll() {
  await pool.query(
    `truncate table payouts, split_confirmations, pickups, recipients, collectors, sessions, users, locations, businesses, leads restart identity cascade`,
  );
}

export async function createAdmin(email = 'admin@test.lt', password = 'admin-pass-1') {
  await db.insert(users).values({ email, name: 'Admin', passwordHash: await hashPassword(password), role: 'admin' });
  return login(email, password);
}

export async function login(email: string, password: string) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').set('Content-Type', 'application/json').send({ email, password });
  if (res.status !== 200) throw new Error(`Login failed ${res.status} ${JSON.stringify(res.body)}`);
  return agent;
}

export type Agent = Awaited<ReturnType<typeof login>>;

/** JSON užklausa (serveris reikalauja JSON visoms keičiančioms užklausoms). */
export const json = (agent: Agent, method: 'post' | 'put' | 'patch' | 'delete', url: string, body: unknown = {}) =>
  agent[method](url)
    .set('Content-Type', 'application/json')
    .send(body as object);
