# Testavimas

## Automatiniai testai

| Lygis             | Kur                             | Paleidimas         | Ką tikrina                                                                                  |
| ----------------- | ------------------------------- | ------------------ | ------------------------------------------------------------------------------------------- |
| Vienetiniai       | `packages/shared/src/*.test.ts` | `npm test`         | Pasidalijimas, centų apvalinimas, 50/50, IBAN                                               |
| API integraciniai | `apps/api/test/`                | `npm test`         | Teisės, paraiškos, visas pinigų srautas, šifravimas, dublikatai, žurnalas                   |
| E2E (naršyklė)    | `e2e/`                          | `npm run test:e2e` | Paraiška → paskyra → užsakymas → kvitas → pasidalijimas → SEPA → pervesta; telefono vaizdas |

Reikalingos DB: `priduotitara_test` (API testams) ir `priduotitara_e2e` (E2E). `docker compose up -d` sukuria testinę automatiškai; E2E: `createdb priduotitara_e2e`.

Viską iš karto: `npm run check` (lint, formatas, tipai, testai).

## Rankinis patikrinimas prieš bandomąjį paleidimą

Demonstraciniai duomenys: `npm run db:seed:demo --workspace=@priduotitara/api`.

**Klientas (`baras@demo.lt` / `demo12345`)**

- [ ] Užsakyti paėmimą (visi kiekiai, „Pasirinkti laiką“ reikalauja datos)
- [ ] Negalima turėti daugiau nei 3 laukiančių užsakymų
- [ ] Atšaukti laukiantį užsakymą; priskirto po „Pakeliui“ – nebegalima
- [ ] Pridėti gavėją su neteisingu IBAN – rodoma klaida
- [ ] Pridėti gavėją be IBAN → nukopijuoti nuorodą → atidaryti kitoje naršyklėje → įvesti IBAN
- [ ] Procentai ≠ 100 – negalima išsaugoti ir patvirtinti
- [ ] Pakeitus gavėjus po patvirtinimo – patvirtinimas dingsta
- [ ] Telefone (iPhone / Android): meniu, užsakymo forma, pasidalijimas

**Registracija**

- [ ] „Registruotis“ → užpildyti formą → patenkama į kliento paskyrą su pranešimu „laukia patvirtinimo“
- [ ] Kol nepatvirtinta – „Kviesti surinkėją“ neaktyvus, bet gavėjus pridėti galima
- [ ] Tas pats el. paštas antrą kartą – klaida
- [ ] Surinkėjo anketa viešame puslapyje → atsiranda „Surinkėjai“ kaip „laukia“

**Administratorius**

- [ ] „Klientai“: laukiantis klientas viršuje → „Patvirtinti“ → klientas gali užsakyti
- [ ] „Naujas slaptažodis“ → senas nebegalioja, klientas atjungiamas

- [ ] Paraiška iš viešo puslapio atsiranda „Klientai“, sukūrus paskyrą rodomas laikinas slaptažodis
- [ ] Priskirti surinkėją, „Pakeliui“, „Paimta“, įvesti kvitą
- [ ] Išmokos: grupė be patvirtinimo – „Laukia kliento“, negalima pasirinkti
- [ ] SEPA failas įkeliamas į banko testinę aplinką be klaidų
- [ ] „Pervesta“ – suma persikelia, pakartotinai nebeišmokama

**Ribiniai atvejai**

- [ ] Mėnesio pabaiga: paėmimas priduotas 23:59 ir 00:01 (Vilniaus laiku) patenka į skirtingus mėnesius
- [ ] Sesija pasibaigusi – nukreipiama į prisijungimą
- [ ] 10 neteisingų slaptažodžių – laikinas blokavimas
