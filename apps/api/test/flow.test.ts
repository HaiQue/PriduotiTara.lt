import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app, createAdmin, IBANS, json, login, pool, truncateAll, type Agent } from './helpers';

afterAll(() => pool.end());

async function setupClient(admin: Agent, email = 'baras@test.lt') {
  const created = await json(admin, 'post', '/api/admin/clients', {
    company: 'Baras Testas',
    type: 'Baras',
    locationName: 'Centras',
    address: 'Pilies g. 1, Vilnius',
    contactName: 'Rūta',
    email,
  });
  expect(created.status).toBe(201);
  const client = await login(email, created.body.tempPassword);
  const loc = (await client.get('/api/business/locations')).body.locations[0];
  return { client, locationId: loc.id as string };
}

async function addCollector(admin: Agent, iban: string | undefined = IBANS[2]) {
  const res = await json(admin, 'post', '/api/admin/collectors', { name: 'Tomas K.', iban, status: 'active' });
  expect(res.status).toBe(201);
  return res.body.collector.id as string;
}

async function deliveredPickup(admin: Agent, client: Agent, locationId: string, collectorId: string, units: number) {
  const p = await json(client, 'post', '/api/business/pickups', { locationId, bags: '4-6', window: 'asap' });
  expect(p.status).toBe(201);
  const id = p.body.pickup.id;
  expect((await json(admin, 'post', `/api/admin/pickups/${id}/assign`, { collectorId })).status).toBe(200);
  expect((await json(admin, 'post', `/api/admin/pickups/${id}/status`, { status: 'en_route' })).status).toBe(200);
  expect((await json(admin, 'post', `/api/admin/pickups/${id}/status`, { status: 'picked_up' })).status).toBe(200);
  expect((await json(admin, 'post', `/api/admin/pickups/${id}/deliver`, { units })).status).toBe(200);
  return id as string;
}

beforeEach(truncateAll);

describe('autentifikacija ir teisės', () => {
  it('neprisijungęs negauna duomenų', async () => {
    expect((await request(app).get('/api/business/overview')).status).toBe(401);
    expect((await request(app).get('/api/admin/dashboard')).status).toBe(401);
  });

  it('neteisingas slaptažodis – 401', async () => {
    await createAdmin();
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send({ email: 'admin@test.lt', password: 'blogas' });
    expect(res.status).toBe(401);
  });

  it('klientas negali naudoti administratoriaus API', async () => {
    const admin = await createAdmin();
    const { client } = await setupClient(admin);
    expect((await client.get('/api/admin/dashboard')).status).toBe(403);
  });

  it('klientas nemato kito kliento padalinio', async () => {
    const admin = await createAdmin();
    const a = await setupClient(admin, 'a@test.lt');
    const b = await setupClient(admin, 'b@test.lt');
    expect((await a.client.get(`/api/business/overview?locationId=${b.locationId}`)).status).toBe(404);
    expect((await json(a.client, 'post', '/api/business/pickups', { locationId: b.locationId, bags: '1-3', window: 'asap' })).status).toBe(
      404,
    );
  });

  it('keičiančios užklausos be JSON atmetamos (CSRF apsauga)', async () => {
    const admin = await createAdmin();
    const res = await admin.post('/api/auth/logout').type('form').send('x=1');
    expect(res.status).toBe(415);
  });

  it('atsijungus sesija nebegalioja', async () => {
    const admin = await createAdmin();
    await json(admin, 'post', '/api/auth/logout');
    expect((await admin.get('/api/admin/dashboard')).status).toBe(401);
  });
});

describe('paraiškos', () => {
  it('viešoje formoje sukurta paraiška patvirtinama ir sukuriama paskyra', async () => {
    const lead = await request(app).post('/api/public/leads').set('Content-Type', 'application/json').send({
      company: 'Kavinė X',
      contact: 'Jonas',
      email: 'Kavine@Test.lt',
      businessType: 'Kavinė',
      volume: 'Nežinau',
    });
    expect(lead.status).toBe(201);
    const admin = await createAdmin();
    const leads = (await admin.get('/api/admin/leads')).body.leads;
    expect(leads).toHaveLength(1);
    const approved = await json(admin, 'post', `/api/admin/leads/${leads[0].id}/approve`, { locationName: 'Centras', address: 'Gatvė 1' });
    expect(approved.status).toBe(200);
    expect(approved.body.email).toBe('kavine@test.lt');
    await login('kavine@test.lt', approved.body.tempPassword);
    expect((await json(admin, 'post', `/api/admin/leads/${leads[0].id}/approve`, { locationName: 'X' })).status).toBe(409);
  });

  it('netinkama paraiška – aiški klaida', async () => {
    const res = await request(app)
      .post('/api/public/leads')
      .set('Content-Type', 'application/json')
      .send({ company: 'X', email: 'blogas' });
    expect(res.status).toBe(400);
    expect(res.body.issues.length).toBeGreaterThan(0);
  });
});

describe('pilnas pinigų srautas', () => {
  it('paėmimas → pasidalijimas → patvirtinimas → SEPA → pervesta', async () => {
    process.env.PAYOUT_DEBTOR_IBAN = IBANS[0];
    const admin = await createAdmin();
    const { client, locationId } = await setupClient(admin);
    const collectorId = await addCollector(admin);

    // 3 gavėjai: du su IBAN, vienas per kvietimo nuorodą.
    expect((await json(client, 'post', '/api/business/recipients', { locationId, name: 'Rūta J.', iban: IBANS[0] })).status).toBe(201);
    expect((await json(client, 'post', '/api/business/recipients', { locationId, name: 'Darius P.', iban: IBANS[1] })).status).toBe(201);
    expect(
      (await json(client, 'post', '/api/business/recipients', { locationId, name: 'Eglė V.', iban: 'LT000000000000000000' })).status,
    ).toBe(400);
    expect((await json(client, 'post', '/api/business/recipients', { locationId, name: 'Eglė V.' })).status).toBe(201);

    await deliveredPickup(admin, client, locationId, collectorId, 1001); // 100,10 € → 50,05 surinkėjui, 50,05 klientui

    let split = (await client.get(`/api/business/split?locationId=${locationId}`)).body;
    expect(split.totals).toMatchObject({ units: 1001, depositCents: 10010, collectorCents: 5005, clientCents: 5005 });
    expect(split.problem).toMatch(/IBAN/);
    expect((await json(client, 'post', '/api/business/split/confirm', { locationId })).status).toBe(400);

    // Darbuotojas įveda IBAN per nuorodą.
    const token = split.recipients.find((r: { name: string }) => r.name === 'Eglė V.').inviteToken;
    expect((await request(app).get(`/api/public/invite/${token}`)).body.name).toBe('Eglė V.');
    expect(
      (await request(app).post(`/api/public/invite/${token}`).set('Content-Type', 'application/json').send({ iban: 'LT12' })).status,
    ).toBe(400);
    expect(
      (await request(app).post(`/api/public/invite/${token}`).set('Content-Type', 'application/json').send({ iban: IBANS[2] })).status,
    ).toBe(200);
    expect((await request(app).get(`/api/public/invite/${token}`)).status).toBe(404);

    split = (await client.get(`/api/business/split?locationId=${locationId}`)).body;
    expect(split.problem).toBeNull();
    // Lygiomis dalimis: 5005 / 3 = 1669 + 1668 + 1668
    expect(split.recipients.map((r: { previewCents: number }) => r.previewCents)).toEqual([1669, 1668, 1668]);

    // Procentais: suma turi būti 100.
    const ids = split.recipients.map((r: { id: string }) => r.id);
    const bad = await json(client, 'put', '/api/business/split', {
      locationId,
      mode: 'custom',
      pcts: ids.map((id: string) => ({ id, pct: 30 })),
    });
    expect(bad.body.problem).toMatch(/100/);
    const good = await json(client, 'put', '/api/business/split', {
      locationId,
      mode: 'custom',
      pcts: [
        { id: ids[0], pct: 50 },
        { id: ids[1], pct: 25 },
        { id: ids[2], pct: 25 },
      ],
    });
    expect(good.body.recipients.map((r: { previewCents: number }) => r.previewCents)).toEqual([2503, 1251, 1251]);

    // Administratorius dar nemato kaip paruoštos – laukia patvirtinimo.
    let payouts = (await admin.get('/api/admin/payouts')).body;
    expect(payouts.clients[0].status).toBe('waiting_client');
    expect(payouts.collectors[0]).toMatchObject({ status: 'ready', outstandingCents: 5005 });

    expect((await json(client, 'post', '/api/business/split/confirm', { locationId })).body.confirmed).toBe(true);
    payouts = (await admin.get('/api/admin/payouts')).body;
    expect(payouts.clients[0].status).toBe('ready');

    const period = payouts.period;
    const xml = await json(admin, 'post', '/api/admin/payouts/export', { period, locationIds: [locationId], collectorIds: [collectorId] });
    expect(xml.status).toBe(200);
    expect(xml.text).toContain('<NbOfTxs>4</NbOfTxs>');
    expect(xml.text).toContain('<CtrlSum>100.10</CtrlSum>');
    expect(xml.text).toContain(IBANS[2]);

    // Pakartotinis eksportas neduplikuoja.
    const again = await json(admin, 'post', '/api/admin/payouts/export', {
      period,
      locationIds: [locationId],
      collectorIds: [collectorId],
    });
    expect(again.text).toContain('<NbOfTxs>4</NbOfTxs>');

    const paid = await json(admin, 'post', '/api/admin/payouts/mark-paid', {
      period,
      locationIds: [locationId],
      collectorIds: [collectorId],
    });
    expect(paid.body.paid).toBe(4);
    payouts = (await admin.get('/api/admin/payouts')).body;
    expect(payouts.clients[0].status).toBe('paid');
    expect(payouts.summary.paidCents).toBe(10010);

    // Naujas pristatymas tą patį mėnesį – išmokama tik likusi suma.
    await deliveredPickup(admin, client, locationId, collectorId, 20);
    payouts = (await admin.get('/api/admin/payouts')).body;
    expect(payouts.clients[0].outstandingCents).toBe(100);
    expect(payouts.collectors[0].outstandingCents).toBe(100);

    const history = (await client.get(`/api/business/split?locationId=${locationId}`)).body.history;
    expect(history[0]).toMatchObject({ cents: 5005, count: 3, paid: true });
  });

  it('negalima priduoti be surinkėjo ir dvigubai', async () => {
    const admin = await createAdmin();
    const { client, locationId } = await setupClient(admin);
    const p = await json(client, 'post', '/api/business/pickups', { locationId, bags: '1-3', window: 'asap' });
    expect((await json(admin, 'post', `/api/admin/pickups/${p.body.pickup.id}/deliver`, { units: 10 })).status).toBe(409);
    const collectorId = await addCollector(admin);
    await json(admin, 'post', `/api/admin/pickups/${p.body.pickup.id}/assign`, { collectorId });
    expect((await json(admin, 'post', `/api/admin/pickups/${p.body.pickup.id}/deliver`, { units: 10 })).status).toBe(200);
    expect((await json(admin, 'post', `/api/admin/pickups/${p.body.pickup.id}/deliver`, { units: 10 })).status).toBe(409);
    expect((await json(client, 'post', `/api/business/pickups/${p.body.pickup.id}/cancel`)).status).toBe(409);
  });

  it('suplanuotam užsakymui reikia laiko', async () => {
    const admin = await createAdmin();
    const { client, locationId } = await setupClient(admin);
    expect((await json(client, 'post', '/api/business/pickups', { locationId, bags: '1-3', window: 'scheduled' })).status).toBe(400);
  });
});
