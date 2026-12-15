import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app, createAdmin, json, login, pool, truncateAll } from './helpers';

afterAll(() => pool.end());
beforeEach(truncateAll);

const registration = (email: string) => ({
  company: 'Kavinė „Testas“',
  businessType: 'Kavinė',
  address: 'Gedimino pr. 1, Vilnius',
  contactName: 'Rasa',
  phone: '+37060000000',
  email,
  password: 'slaptazodis1',
  acceptTerms: true,
});

const register = (body: object) => request.agent(app).post('/api/auth/register').set('Content-Type', 'application/json').send(body);

describe('savarankiška verslo registracija', () => {
  it('sukuria paskyrą, prisijungia, bet užsakyti negalima iki patvirtinimo', async () => {
    const agent = request.agent(app);
    const res = await agent.post('/api/auth/register').set('Content-Type', 'application/json').send(registration('Rasa@Kavine.lt'));
    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ email: 'rasa@kavine.lt', role: 'business', businessStatus: 'pending' });

    const me = await agent.get('/api/auth/me');
    expect(me.body.user.businessStatus).toBe('pending');

    const locs = await agent.get('/api/business/locations');
    expect(locs.body.locations[0]).toMatchObject({ name: 'Kavinė „Testas“', address: 'Gedimino pr. 1, Vilnius' });

    const order = await json(agent, 'post', '/api/business/pickups', { bags: '1-3', window: 'asap' });
    expect(order.status).toBe(403);

    // Gavėjus susivesti galima jau dabar.
    const rec = await json(agent, 'post', '/api/business/recipients', { name: 'Tomas' });
    expect(rec.status).toBe(201);
  });

  it('validacija ir dublikatai', async () => {
    const bad = await register({ ...registration('x@y.lt'), password: 'short', acceptTerms: false });
    expect(bad.status).toBe(400);
    const paths = bad.body.issues.map((i: { path: string }) => i.path);
    expect(paths).toEqual(expect.arrayContaining(['password', 'acceptTerms']));

    expect((await register(registration('dup@test.lt'))).status).toBe(201);
    const dup = await register(registration('DUP@test.lt'));
    expect(dup.status).toBe(409);
  });

  it('administratorius mato laukiantį klientą, patvirtina ir gali sugeneruoti naują slaptažodį', async () => {
    await register(registration('naujas@test.lt'));
    const admin = await createAdmin();

    const dash = await admin.get('/api/admin/dashboard');
    expect(dash.body.actions.pendingClients).toBe(1);

    const clients = await admin.get('/api/admin/clients');
    const c = clients.body.clients[0];
    expect(c).toMatchObject({ status: 'pending', phone: '+37060000000' });

    expect((await json(admin, 'post', `/api/admin/clients/${c.id}/activate`)).status).toBe(200);
    const client = await login('naujas@test.lt', 'slaptazodis1');
    expect((await client.get('/api/auth/me')).body.user.businessStatus).toBe('active');
    expect((await json(client, 'post', '/api/business/pickups', { bags: '1-3', window: 'asap' })).status).toBe(201);

    const reset = await json(admin, 'post', `/api/admin/clients/${c.id}/reset-password`);
    expect(reset.body.email).toBe('naujas@test.lt');
    // Sena sesija nebegalioja, senas slaptažodis – irgi.
    expect((await client.get('/api/auth/me')).body.user).toBeNull();
    await expect(login('naujas@test.lt', 'slaptazodis1')).rejects.toThrow();
    await login('naujas@test.lt', reset.body.tempPassword);

    const audit = await pool.query(
      `select action from audit_log where action like 'business.%' or action like 'user.%' order by created_at`,
    );
    expect(audit.rows.map((r) => r.action)).toEqual(
      expect.arrayContaining(['business.register', 'business.activate', 'user.reset_password']),
    );
  });

  it('administratoriaus sukurti klientai iškart aktyvūs; kiti neturi prieigos prie naujų veiksmų', async () => {
    const admin = await createAdmin();
    const created = await json(admin, 'post', '/api/admin/clients', {
      company: 'Baras B',
      locationName: 'Centras',
      contactName: 'Ona O.',
      email: 'ona@test.lt',
    });
    const client = await login('ona@test.lt', created.body.tempPassword);
    expect((await client.get('/api/auth/me')).body.user.businessStatus).toBe('active');
    expect((await json(client, 'post', `/api/admin/clients/${created.body.businessId}/activate`)).status).toBe(403);
    expect((await json(client, 'post', `/api/admin/clients/${created.body.businessId}/reset-password`)).status).toBe(403);
  });
});

describe('surinkėjo anketa', () => {
  it('sukuria laukiantį surinkėją', async () => {
    const res = await request(app)
      .post('/api/public/collectors')
      .set('Content-Type', 'application/json')
      .send({ name: 'Lukas', phone: '+37061111111', area: 'Žirmūnai' });
    expect(res.status).toBe(201);
    const admin = await createAdmin();
    const list = await admin.get('/api/admin/collectors');
    expect(list.body.collectors[0]).toMatchObject({ name: 'Lukas', status: 'pending', area: 'Žirmūnai' });
    const bad = await request(app).post('/api/public/collectors').set('Content-Type', 'application/json').send({ name: 'L' });
    expect(bad.status).toBe(400);
  });
});
