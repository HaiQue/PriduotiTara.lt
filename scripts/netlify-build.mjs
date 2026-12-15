// Netlify build'as: sukompiliuoja projektą ir, jei prijungta duomenų bazė, pritaiko migracijas
// bei sukuria administratorių. Klaidos atveju build'as sustoja su aiškiu pranešimu.
import { execSync } from 'node:child_process';

const run = (cmd) => execSync(cmd, { stdio: 'inherit' });
const fail = (msg) => {
  console.error(`\n✖ ${msg}\n`);
  process.exit(1);
};

run('npm run build');

const dbUrl = process.env.DATABASE_URL || process.env.NETLIFY_DATABASE_URL;
if (!dbUrl) {
  fail('Nėra duomenų bazės. Netlify: Extensions → Neon (Netlify DB) arba nustatykite DATABASE_URL. Žr. docs/NETLIFY.md');
}
const key = process.env.IBAN_ENCRYPTION_KEY;
if (!key || Buffer.from(key, 'base64').length !== 32) {
  fail('Nustatykite IBAN_ENCRYPTION_KEY (32 baitai base64, pvz. `openssl rand -base64 32`). Žr. docs/NETLIFY.md');
}
if ((process.env.SEED_ADMIN_PASSWORD ?? '').length < 10) {
  fail('Nustatykite SEED_ADMIN_PASSWORD (bent 10 simbolių) ir SEED_ADMIN_EMAIL – taip bus sukurtas administratorius. Žr. docs/NETLIFY.md');
}

// Migracijoms – tiesioginis (ne per ryšių telkinį) Neon ryšys, jei jis yra.
const migrateEnv = { ...process.env, DATABASE_URL: process.env.NETLIFY_DATABASE_URL_UNPOOLED || dbUrl };
execSync('node apps/api/dist/db/migrate.js', { stdio: 'inherit', env: migrateEnv });
run('node apps/api/dist/db/seed.js');
