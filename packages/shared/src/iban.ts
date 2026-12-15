/** Pašalina tarpus ir paverčia didžiosiomis raidėmis. */
export function normalizeIban(input: string): string {
  return input.replace(/\s+/g, '').toUpperCase();
}

/** IBAN kontrolinės sumos (mod 97) patikra. Lietuviškas IBAN – 20 simbolių. */
export function isValidIban(input: string): boolean {
  const iban = normalizeIban(input);
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(iban)) return false;
  if (iban.startsWith('LT') && iban.length !== 20) return false;
  const rearranged = iban.slice(4) + iban.slice(0, 4);
  let remainder = 0;
  for (const ch of rearranged) {
    const code = ch >= 'A' && ch <= 'Z' ? String(ch.charCodeAt(0) - 55) : ch;
    for (const d of code) remainder = (remainder * 10 + Number(d)) % 97;
  }
  return remainder === 1;
}

/** Rodo tik paskutinius 4 simbolius: „LT•• •••• •••• •••• 4821“. */
export function maskIban(input: string): string {
  const iban = normalizeIban(input);
  return `${iban.slice(0, 2)}•• •••• •••• •••• ${iban.slice(-4)}`;
}
