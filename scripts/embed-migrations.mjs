// Įdeda drizzle migracijas į TypeScript modulį, kad serverless funkcija (Netlify)
// galėtų jas pritaikyti pati, be failų sistemos ir be atskiro build žingsnio.
// Paleidžiama automatiškai po `npm run db:generate`.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.join(root, 'apps/api/drizzle');
const journal = JSON.parse(readFileSync(path.join(dir, 'meta/_journal.json'), 'utf8'));
const files = Object.fromEntries(journal.entries.map((e) => [e.tag, readFileSync(path.join(dir, `${e.tag}.sql`), 'utf8')]));

const out = `// Sugeneruota scripts/embed-migrations.mjs – neredaguokite ranka.
export const journal = ${JSON.stringify(journal, null, 2)};

export const migrationFiles: Record<string, string> = ${JSON.stringify(files, null, 2)};
`;
writeFileSync(path.join(root, 'apps/api/src/db/migrations.generated.ts'), out);
console.log(`Įdėtos ${journal.entries.length} migracijos`);
