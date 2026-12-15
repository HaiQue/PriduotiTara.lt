# Architektūra

## Apžvalga

```
Naršyklė (React SPA)  ──/api──▶  Express API  ──▶  PostgreSQL
        │                            │
        └──── @priduotitara/shared ──┘   (pinigų logika, IBAN, tipai, API kontraktas)
```

Produkcijoje du variantai:

- **Netlify** (dabar): svetainė – statiniai failai, API – viena Netlify Function, DB – Netlify DB (Neon). Žr. [NETLIFY.md](NETLIFY.md).
- **Vienas Node procesas** (`npm start`) atiduoda ir API, ir svetainę – tinka bet kuriam VPS.

## Duomenų modelis

| Lentelė               | Paskirtis                                                                         |
| --------------------- | --------------------------------------------------------------------------------- |
| `businesses`          | Verslas (klientas)                                                                |
| `locations`           | Verslo padalinys – paėmimo vieta, adresas, pasidalijimo režimas                   |
| `users`               | Paskyros: `admin`, `business` (susieta su verslu), `collector` (ateičiai)         |
| `sessions`            | Prisijungimo sesijos (saugoma tik žetono `sha256`)                                |
| `recipients`          | Padalinio gavėjai (darbuotojai), jų dalis ir **šifruotas** IBAN                   |
| `collectors`          | Surinkėjai, būsena, **šifruotas** IBAN                                            |
| `pickups`             | Paėmimai: būsenos, surinkėjas, vienetai, užstatas, kvito nr.                      |
| `split_confirmations` | Klientas patvirtino mėnesio pasidalijimą                                          |
| `payouts`             | Išmokų eilutės (klientų gavėjams ir surinkėjams), kas ir kada pažymėjo „pervesta“ |
| `leads`               | Paraiškos iš viešo puslapio                                                       |
| `audit_log`           | Pinigų ir gavėjų veiksmų žurnalas: kas, ką, kada                                  |

## Paėmimo būsenos

```
pending ─▶ assigned ─▶ en_route ─▶ picked_up ─▶ delivered
   │           │
   └───────────┴──▶ cancelled
```

Kol surinkėjai neturi programėlės, būsenas keičia administratorius. Priduodant įvedamas vienetų skaičius ir kvito numeris.

## Pinigų srautas

1. `delivered` paėmimas → `deposit_cents = units × 10`.
2. `shares()` – 50 % surinkėjui, 50 % klientui (`packages/shared/src/money.ts`).
3. Kliento dalis dalijama `splitAmount()` – lygiai arba procentais; centų likučiai paskirstomi didžiausių likučių metodu.
4. Išmokos skaičiuojamos „likučio“ principu: `uždirbta − jau sukurtos išmokos`. Todėl pakartotinis eksportas ar vėlesni tą patį mėnesį priduoti paėmimai nedubliuoja pinigų.
5. `materialize()` vyksta transakcijoje su `pg_advisory_xact_lock` pagal laikotarpį – lygiagretūs paspaudimai nesukuria dublikatų (yra testas).

Laikotarpis – kalendorinis mėnuo pagal **Europe/Vilnius** laiką.

## Saugumas

| Rizika                   | Sprendimas                                                                         |
| ------------------------ | ---------------------------------------------------------------------------------- |
| Slaptažodžiai            | `scrypt` su atsitiktine druska                                                     |
| Sesijų vagystė           | `httpOnly`, `SameSite=Lax`, `Secure` produkcijoje; DB saugoma tik maiša            |
| CSRF                     | Keičiančios užklausos priimamos tik `application/json`                             |
| Slaptažodžių spėliojimas | 10 nesėkmių / 10 min. pagal IP + el. paštą                                         |
| IBAN nutekėjimas         | AES-256-GCM šifravimas DB, API grąžina tik užmaskuotą                              |
| Kito kliento duomenys    | Kiekviena kliento užklausa tikrina, ar padalinys priklauso jo verslui (yra testai) |
| Antraštės                | `helmet` (CSP, HSTS, nosniff ir kt.)                                               |
| Atsekamumas              | `audit_log` + `payouts.paid_by`                                                    |

## Sprendimų žurnalas

- **Drizzle, ne Prisma** – grynas TypeScript, nereikia atsisiųsti variklio failų, SQL arti kodo.
- **Sesijos DB, ne JWT** – galima atšaukti iš karto (atsijungimas, užblokavimas).
- **SEPA failas, ne banko API** – bandomajam etapui pakanka; vėliau galima prijungti Revolut Business / Wise / Paysera API.
- **Kortelių duomenų nerenkame** – pervedimams pakanka IBAN, nereikia PCI DSS.
- **Vienas Node procesas** – paprasta talpinti; atskirti API ir statinę svetainę galima bet kada.

## Žinomi apribojimai ir kiti žingsniai

- Surinkėjų programėlė (dabar būsenas keičia administratorius).
- El. laiškai / SMS (kvietimai, priminimai) – dabar nuoroda kopijuojama ranka.
- Žemėlapis su Google Maps API (reikia API rakto); dabar – nuorodos į Google Maps.
- Prisijungimų ribojimas laikomas atmintyje – keliems serverio egzemplioriams reikės Redis.
- Teisinė dalis: pinigų srautas per surinkėją, mokesčiai darbuotojams, privatumo politika – prieš paleidimą pasitarti su teisininku / buhalteriu.
