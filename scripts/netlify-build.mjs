// Netlify build'as: sukompiliuoja projektą. Duomenų bazę paruošia pati API funkcija
// (pirmoji užklausa), todėl build'as nesustoja net jei DB dar neprijungta –
// tik aiškiai praneša, ko trūksta.
import { execSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';

execSync('npm run build', { stdio: 'inherit' });

const warnings = [];
if (!process.env.DATABASE_URL && !process.env.NETLIFY_DATABASE_URL) {
  warnings.push('Nėra duomenų bazės: Netlify → Extensions → Neon → Add database (ir „Claim database“).');
}
const key = process.env.IBAN_ENCRYPTION_KEY;
if (!key || Buffer.from(key, 'base64').length !== 32) {
  warnings.push(
    `Nėra IBAN_ENCRYPTION_KEY. Galite naudoti šį naujai sugeneruotą (išsaugokite slaptažodžių tvarkyklėje): ${randomBytes(32).toString('base64')}`,
  );
}
if ((process.env.SEED_ADMIN_PASSWORD ?? '').length < 10) {
  warnings.push('Nėra SEED_ADMIN_PASSWORD (bent 10 simbolių) ir SEED_ADMIN_EMAIL – be jų nebus sukurtas administratorius.');
}

if (warnings.length) {
  console.warn('\n⚠ Svetainė įkelta, bet registracija ir prisijungimas neveiks, kol nesutvarkysite:');
  for (const w of warnings) console.warn(`  • ${w}`);
  console.warn('  Pakeitę nustatymus paspauskite Deploys → Trigger deploy. Instrukcija: docs/NETLIFY.md\n');
}
