# Paleidimas Netlify

Netlify atiduoda svetainę (`apps/web/dist`), o API veikia kaip viena **Netlify Function** (`netlify/functions/api.ts`).
Visi nustatymai yra `netlify.toml` – Netlify juos pritaiko automatiškai.

## 1. Projektas susietas su GitHub

Netlify → **Project configuration → Build & deploy → Continuous deployment**: repozitorija `HaiQue/PriduotiTara.lt`, šaka su naujausiu kodu.
Build komandos ir „Publish directory“ laukų pildyti nereikia – juos nustato `netlify.toml`.

> Jei svetainę įkėlėte rankiniu būdu (nutempdami aplanką) – API neveiks. Reikia susieti su GitHub.

## 2. Duomenų bazė (Netlify DB / Neon)

Netlify → **Extensions → Neon → Add database** (arba kompiuteryje `npx netlify db init`).
Netlify automatiškai nustato `NETLIFY_DATABASE_URL`.

- **Būtinai paspauskite „Claim database“** ir susiekite su nemokama Neon paskyra – nepatvirtinta DB po 7 dienų ištrinama.
- Regioną rinkitės Europoje (Frankfurtas).

Galima naudoti ir bet kurią kitą PostgreSQL – tada nustatykite `DATABASE_URL`.

## 3. Aplinkos kintamieji

Netlify → **Project configuration → Environment variables**:

| Kintamasis                                                        | Reikšmė                                                                                                                                                                                         |
| ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `IBAN_ENCRYPTION_KEY`                                             | `openssl rand -base64 32` arba `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`. **Išsaugokite slaptažodžių tvarkyklėje** – praradus raktą, IBAN nebeiššifruosite. |
| `SEED_ADMIN_EMAIL`                                                | Jūsų administratoriaus el. paštas                                                                                                                                                               |
| `SEED_ADMIN_PASSWORD`                                             | Bent 10 simbolių. Prisijungę galite jį pakeisti.                                                                                                                                                |
| `SEED_ADMIN_NAME`                                                 | Jūsų vardas                                                                                                                                                                                     |
| `PAYOUT_DEBTOR_NAME` / `PAYOUT_DEBTOR_IBAN` / `PAYOUT_DEBTOR_BIC` | Jūsų įmonės sąskaita SEPA failui (galima vėliau)                                                                                                                                                |

## 4. Paleidimas

**Deploys → Trigger deploy → Deploy site**. Build'as niekada nesustoja dėl nustatymų: svetainė įkeliama visada, o build žurnale
(„Deploy log“) parašyta, ko dar trūksta. Ten pat rasite ir naujai sugeneruotą `IBAN_ENCRYPTION_KEY` reikšmę.

Pirmoji užklausa į API pati paruošia duomenų bazę (migracijos) ir sukuria administratorių.

Patikrinimas: `https://<jūsų-adresas>.netlify.app/api/health`:

- `{"ok":true}` – viskas veikia;
- `503` su sąrašu `missing` – parašyta, ko trūksta.

> Pakeitus aplinkos kintamuosius, visada reikia **Trigger deploy** – kitaip funkcija jų nemato.

## Pastabos

- Funkcijų regioną verta nustatyti tą patį kaip DB (**Project configuration → Functions → Region**), jei jūsų planas tai leidžia – greitesni atsakymai.
- Prisijungimų ir registracijų ribojimas laikomas kiekvieno funkcijos egzemplioriaus atmintyje – bandomajam etapui pakanka.
- Savo domeną (`priduotitara.lt`) prijunkite per **Domain management**; HTTPS Netlify suteikia automatiškai.
