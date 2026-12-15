import { defineConfig } from 'tsup';

export default defineConfig({
  entry: { index: 'src/index.ts', 'db/migrate': 'src/db/migrate.ts', 'db/seed': 'src/db/seed.ts' },
  format: 'esm',
  target: 'node22',
  clean: true,
  splitting: false,
  // Bendras paketas rašytas TypeScript – įtraukiame jį į bundle.
  noExternal: ['@priduotitara/shared'],
});
