function required(name: string, fallback?: string): string {
  const v = process.env[name] ?? fallback;
  if (v === undefined || v === '') throw new Error(`Trūksta aplinkos kintamojo ${name}`);
  return v;
}

const isProd = process.env.NODE_ENV === 'production';

export const env = {
  isProd,
  port: Number(process.env.PORT ?? 3001),
  databaseUrl: required('DATABASE_URL', isProd ? undefined : 'postgres://priduotitara:priduotitara@localhost:5432/priduotitara'),
  /** Mokėtojo (jūsų įmonės) duomenys SEPA failui. Skaitomi kaskart – galima keisti be perkrovimo testuose. */
  get payoutDebtorName() {
    return process.env.PAYOUT_DEBTOR_NAME ?? 'PriduotiTara';
  },
  get payoutDebtorIban() {
    return process.env.PAYOUT_DEBTOR_IBAN ?? '';
  },
  get payoutDebtorBic() {
    return process.env.PAYOUT_DEBTOR_BIC ?? '';
  },
  sessionDays: 30,
};
