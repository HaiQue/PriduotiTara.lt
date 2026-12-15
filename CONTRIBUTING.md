# Kaip prisidėti

1. Šaka nuo `main`: `feature/trumpas-aprasas` arba `fix/...`.
2. Prieš commit: `npm run check` (lint, Prettier, TypeScript, testai). CI paleidžia tą patį ir E2E.
3. Pakeitus DB schemą (`apps/api/src/db/schema.ts`): `npm run db:generate`, migraciją įtraukite į commit.
4. Pinigų logika – tik `packages/shared` arba `apps/api/src/services`, visada centais ir su testu.
5. Naujas API atsakymas – tipą aprašykite `packages/shared/src/api.ts`.
6. UI tekstai – lietuviškai; mygtukai, formos ir lentelės – prieinami (žr. `components/ui.tsx`).
7. Pull request – su trumpu aprašu ir ekrano nuotrauka, jei keitėte sąsają.
