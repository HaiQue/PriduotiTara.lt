import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { journal, migrationFiles } from '../src/db/migrations.generated';

const dir = path.resolve(import.meta.dirname, '../drizzle');

describe('į kodą įdėtos migracijos', () => {
  it('sutampa su apps/api/drizzle (jei ne – paleiskite node scripts/embed-migrations.mjs)', () => {
    expect(journal).toEqual(JSON.parse(readFileSync(path.join(dir, 'meta/_journal.json'), 'utf8')));
    for (const e of journal.entries) expect(migrationFiles[e.tag]).toBe(readFileSync(path.join(dir, `${e.tag}.sql`), 'utf8'));
  });
});
