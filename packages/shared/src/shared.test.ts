import { describe, expect, it } from 'vitest';
import { splitAmount, isValidIban, maskIban, shares, depositCents, SplitError } from './index';

describe('splitAmount', () => {
  it('lygiomis dalimis, suma išlieka', () => {
    const r = splitAmount(
      6200,
      [
        { id: 'a', pct: 0 },
        { id: 'b', pct: 0 },
        { id: 'c', pct: 0 },
        { id: 'd', pct: 0 },
      ],
      'equal',
    );
    expect(r.map((x) => x.cents)).toEqual([1550, 1550, 1550, 1550]);
  });
  it('centų likučiai paskirstomi', () => {
    const r = splitAmount(
      100,
      [
        { id: 'a', pct: 0 },
        { id: 'b', pct: 0 },
        { id: 'c', pct: 0 },
      ],
      'equal',
    );
    expect(r.reduce((s, x) => s + x.cents, 0)).toBe(100);
    expect(r.map((x) => x.cents)).toEqual([34, 33, 33]);
  });
  it('procentais', () => {
    const r = splitAmount(
      6200,
      [
        { id: 'a', pct: 40 },
        { id: 'b', pct: 60 },
      ],
      'custom',
    );
    expect(r.map((x) => x.cents)).toEqual([2480, 3720]);
  });
  it('procentų suma ne 100 – klaida', () => {
    expect(() => splitAmount(100, [{ id: 'a', pct: 40 }], 'custom')).toThrow(SplitError);
  });
});

describe('money', () => {
  it('50/50', () => {
    expect(depositCents(1240)).toBe(12400);
    expect(shares(12400)).toEqual({ collectorCents: 6200, clientCents: 6200 });
    expect(shares(5)).toEqual({ collectorCents: 2, clientCents: 3 });
  });
});

describe('iban', () => {
  it('tikrina kontrolinę sumą', () => {
    expect(isValidIban('LT12 1000 0111 0100 1000')).toBe(true);
    expect(isValidIban('LT12 1000 0111 0100 1001')).toBe(false);
    expect(isValidIban('LT121000')).toBe(false);
  });
  it('maskuoja', () => {
    expect(maskIban('LT121000011101001000')).toBe('LT•• •••• •••• •••• 1000');
  });
});
