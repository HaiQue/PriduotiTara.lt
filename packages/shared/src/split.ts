export type SplitMode = 'equal' | 'custom';

export interface SplitInput {
  id: string;
  /** Procentai, naudojami tik „custom“ režimu. Sveiki skaičiai 0–100. */
  pct: number;
}

export interface SplitLine {
  id: string;
  pct: number;
  cents: number;
}

export class SplitError extends Error {}

/**
 * Padalina sumą (centais) gavėjams. Centų likučiai paskirstomi didžiausių
 * likučių metodu, todėl dalių suma visada lygi pradinei sumai.
 */
export function splitAmount(totalCents: number, recipients: SplitInput[], mode: SplitMode): SplitLine[] {
  if (recipients.length === 0) throw new SplitError('Nėra gavėjų');
  const weights =
    mode === 'equal' ? recipients.map(() => 1) : recipients.map((r) => r.pct);
  if (mode === 'custom') {
    const sum = weights.reduce((a, b) => a + b, 0);
    if (sum !== 100) throw new SplitError(`Procentų suma turi būti 100, dabar ${sum}`);
    if (weights.some((w) => w < 0 || !Number.isInteger(w))) throw new SplitError('Netinkami procentai');
  }
  const weightSum = weights.reduce((a, b) => a + b, 0);
  const raw = weights.map((w) => (totalCents * w) / weightSum);
  const floors = raw.map(Math.floor);
  let rest = totalCents - floors.reduce((a, b) => a + b, 0);
  const order = raw
    .map((v, i) => ({ i, frac: v - Math.floor(v) }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (const { i } of order) {
    if (rest <= 0) break;
    floors[i]! += 1;
    rest -= 1;
  }
  return recipients.map((r, i) => ({
    id: r.id,
    pct: mode === 'equal' ? Math.round((10000 / recipients.length)) / 100 : r.pct,
    cents: floors[i]!,
  }));
}
