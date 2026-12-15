/** Užstato vertė už vieną pakuotę, centais (0,10 €). */
export const DEPOSIT_CENTS_PER_UNIT = 10;
/** Surinkėjo dalis procentais nuo užstato vertės. Likusi dalis atitenka klientui. */
export const COLLECTOR_SHARE_PCT = 50;

/** Visos sumos sistemoje laikomos sveikais centais, kad nebūtų apvalinimo klaidų. */
export function depositCents(units: number): number {
  return units * DEPOSIT_CENTS_PER_UNIT;
}

export function shares(totalCents: number): { collectorCents: number; clientCents: number } {
  const collectorCents = Math.floor((totalCents * COLLECTOR_SHARE_PCT) / 100);
  return { collectorCents, clientCents: totalCents - collectorCents };
}

const eur = new Intl.NumberFormat('lt-LT', { style: 'currency', currency: 'EUR' });
export function formatEur(cents: number): string {
  return eur.format(cents / 100);
}

const num = new Intl.NumberFormat('lt-LT');
export function formatNumber(n: number): string {
  return num.format(n);
}
