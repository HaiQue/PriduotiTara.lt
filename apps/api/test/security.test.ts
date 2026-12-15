import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app, createAdmin, IBANS, json, login, pool, truncateAll } from './helpers';
import { decryptIban, encryptIban } from '../src/lib/crypto';

afterAll(() => pool.end());
beforeEach(truncateAll);

describe('IBAN šifravimas', () => {
  it('užšifruoja ir iššifruoja; kiekvieną kartą skirtingas šifras', () => {
    const a = encryptIban('lt12 1000 0111 0100 1000');
    const b = encryptIban(IBANS[0]!);
    expect(a).not.toBe(b);
    expect(a.startsWith('v1:')).toBe(true);
    expect(decryptIban(a)).toBe(IBANS[0]);
  });

  it('duomenų bazėje IBAN nėra atviru tekstu, API grąžina tik užmaskuotą', async () => {
    const admin = await createAdmin();
    const res = await json(admin, 'post', '/api/admin/collectors', { name: 'Ieva P.', iban: IBANS[1], status: 'active' });
    expect(res.body.collector.ibanMasked).toBe('LT•• •••• •••• •••• 8901');
    expect(JSON.stringify(res.body)).not.toContain(IBANS[1]);
    const raw = await pool.query('select iban from collectors');
    expect(raw.rows[0].iban).not.toContain('8901');
    expect(decryptIban(raw.rows[0].iban)).toBe(IBANS[1]);
  });
});

describe('saugumo antraštės', () => {
  it('helmet antraštės nustatytos', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toContain("default-src 'self'");
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});

describe('išmokų apsauga nuo dublikatų ir žurnalas', () => {
  it('lygiagretūs „pervesta“ paspaudimai nesukuria dvigubų išmokų; veiksmai žurnale', async () => {
    const admin = await createAdmin();
    const created = await json(admin, 'post', '/api/admin/clients', {
      company: 'Baras B',
      locationName: 'Centras',
      contactName: 'Jonas',
      email: 'b@test.lt',
    });
    const client = await login('b@test.lt', created.body.tempPassword);
    const locationId = (await client.get('/api/business/locations')).body.locations[0].id;
    await json(client, 'post', '/api/business/recipients', { locationId, name: 'Jonas J.', iban: IBANS[0] });
    const collectorId = (await json(admin, 'post', '/api/admin/collectors', { name: 'Tomas K.', iban: IBANS[2], status: 'active' })).body
      .collector.id;
    const p = (await json(client, 'post', '/api/business/pickups', { locationId, bags: '1-3', window: 'asap' })).body.pickup.id;
    await json(admin, 'post', `/api/admin/pickups/${p}/assign`, { collectorId });
    await json(admin, 'post', `/api/admin/pickups/${p}/deliver`, { units: 500, receiptNo: 'K-123' });
    await json(client, 'post', '/api/business/split/confirm', { locationId });

    const period = (await admin.get('/api/admin/payouts')).body.period;
    const body = { period, locationIds: [locationId], collectorIds: [collectorId] };
    const results = await Promise.all(Array.from({ length: 5 }, () => json(admin, 'post', '/api/admin/payouts/mark-paid', body)));
    expect(results.every((r) => r.status === 200)).toBe(true);

    const sums = await pool.query(
      'select kind, sum(amount_cents)::int as cents, count(*)::int as n from payouts group by kind order by kind',
    );
    expect(sums.rows).toEqual([
      { kind: 'client', cents: 2500, n: 1 },
      { kind: 'collector', cents: 2500, n: 1 },
    ]);
    const paidBy = await pool.query('select distinct paid_by from payouts');
    expect(paidBy.rows).toHaveLength(1);

    const log = await pool.query('select action from audit_log order by created_at');
    const actions = log.rows.map((r) => r.action);
    expect(actions).toEqual(
      expect.arrayContaining(['client.create', 'recipient.create', 'pickup.deliver', 'split.confirm', 'payouts.mark_paid']),
    );
    const receipt = await pool.query('select receipt_no from pickups');
    expect(receipt.rows[0].receipt_no).toBe('K-123');
  });
});
