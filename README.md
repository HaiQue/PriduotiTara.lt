# PriduotiTara.lt

Platforma taros (užstato pakuočių) surinkimui: verslas užsako paėmimą, surinkėjas paima tarą ir priduoda į taromatą, o užstato vertė dalijama **50 / 50** – pusė surinkėjui, pusė verslo komandai (padalinta darbuotojams pagal jų pasirinktą pasidalijimą).

## Struktūra

```
apps/
  api/        Node.js + Express + PostgreSQL (Drizzle ORM)
  web/        React + Vite + Tailwind CSS
packages/
  shared/     Bendra logika: pinigai, pasidalijimas, IBAN tikrinimas, tipai
```

| Vaidmuo            | Kas mato                                               | Kelias         |
| ------------------ | ------------------------------------------------------ | -------------- |
| Lankytojas         | Viešas puslapis ir paraiškos forma                     | `/`            |
| Administratorius   | Užsakymai, surinkėjai, klientai, išmokos (SEPA)        | `/admin`       |
| Klientas (verslas) | Paėmimo užsakymas, istorija, pasidalijimas, nustatymai | `/klientas`    |
| Darbuotojas        | Savo IBAN įvedimas per nuorodą                         | `/iban/:token` |

## Paleidimas kūrimui

Reikia: Node.js 22+, PostgreSQL 16 (arba Docker).

```bash
npm install
cp .env.example .env              # pakeiskite slaptažodį ir IBAN
docker compose up -d              # PostgreSQL (jei neturite savo)
npm run db:migrate                # sukuria lenteles
npm run db:seed                   # sukuria administratorių iš .env
npm run db:seed:demo --workspace=@priduotitara/api   # (nebūtina) demonstraciniai duomenys
npm run dev                       # API :3001 + svetainė http://localhost:5173
```

Demonstraciniai prisijungimai (tik `db:seed:demo`): `baras@demo.lt`, `kavine@demo.lt`, `restoranas@demo.lt` – slaptažodis `demo12345`.

## Komandos

| Komanda               | Ką daro                                                                 |
| --------------------- | ----------------------------------------------------------------------- |
| `npm run dev`         | API ir svetainė su automatiniu perkrovimu                               |
| `npm run typecheck`   | TypeScript tikrinimas visuose paketuose                                 |
| `npm test`            | Vienetiniai ir API integraciniai testai (reikia `priduotitara_test` DB) |
| `npm run test:e2e`    | Naršyklės testai visam keliui (reikia `priduotitara_e2e` DB)            |
| `npm run check`       | Lint + formatas + tipai + testai (tas pats kaip CI)                     |
| `npm run build`       | Produkcinis build'as (`apps/api/dist`, `apps/web/dist`)                 |
| `npm run db:generate` | Nauja migracija pakeitus `apps/api/src/db/schema.ts`                    |

Produkcijoje:

```bash
npm ci && npm run build
NODE_ENV=production npm run db:migrate:prod --workspace=@priduotitara/api
NODE_ENV=production npm start --workspace=@priduotitara/api   # API + svetainė viename procese
```

Produkcijoje privalomi `DATABASE_URL`, `IBAN_ENCRYPTION_KEY`, `SEED_ADMIN_PASSWORD` (pirmam `db:seed`).

## Kaip veikia pinigai

1. Surinkėjas priduoda tarą; administratorius įveda vienetų skaičių iš kvito (0,10 € už vnt.).
2. Užstato vertė dalijama 50 / 50 (`packages/shared/src/money.ts`).
3. Klientas nustato, kaip dalinama jo dalis (lygiai arba procentais) ir patvirtina mėnesį.
4. Administratorius eksportuoja SEPA failą (pain.001), įkelia į banką ir pažymi „Pervesta“.
5. Jei tą patį mėnesį priduodama daugiau – išmokama tik likusi suma.

Visos sumos saugomos **centais** (sveikais skaičiais). Centų likučiai dalijant paskirstomi didžiausių likučių metodu – suma visada sutampa.

## Saugumas

- Sesijos – `httpOnly` slapukai, duomenų bazėje saugoma tik žetono maiša.
- Slaptažodžiai – `scrypt`.
- Keičiančios užklausos priimamos tik kaip JSON (CSRF apsauga).
- Kortelių duomenų **nerenkame** – tik IBAN: tikrinamas (mod 97), DB saugomas **šifruotas** (AES-256-GCM, `IBAN_ENCRYPTION_KEY`), rodomas užmaskuotas.
- Pinigų ir gavėjų veiksmai rašomi į `audit_log`.

Daugiau: [docs/NETLIFY.md](docs/NETLIFY.md) (paleidimas internete), [docs/ARCHITEKTURA.md](docs/ARCHITEKTURA.md), [docs/TESTAVIMAS.md](docs/TESTAVIMAS.md), [CONTRIBUTING.md](CONTRIBUTING.md).
