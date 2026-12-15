import { Link } from 'react-router';
import { Logo } from '../components/Logo';

export function Privacy() {
  return (
    <div className="min-h-screen bg-ground">
      <header className="bg-forest">
        <div className="mx-auto flex min-h-[76px] max-w-[880px] items-center px-5 sm:px-8">
          <Logo dark />
        </div>
      </header>
      <main className="mx-auto flex max-w-[880px] flex-col gap-5 px-5 py-12 text-[15px] leading-relaxed text-body sm:px-8 [&_h2]:mt-4 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-ink">
        <h1 className="text-[32px] font-bold tracking-tight text-ink">Privatumo politika ir naudojimo sąlygos</h1>
        <p className="text-sm text-muted">Bandomojo etapo redakcija. Galutinė versija bus paskelbta prieš viešą paleidimą.</p>

        <h2>Kokius duomenis renkame</h2>
        <ul className="list-disc pl-5">
          <li>Verslo paskyrai: įmonės pavadinimą, paėmimo adresą, kontaktinio asmens vardą, el. paštą ir telefoną.</li>
          <li>Išmokoms: gavėjų (darbuotojų) vardus ir banko sąskaitų numerius (IBAN).</li>
          <li>Paslaugai teikti: paėmimų istoriją, priduotų pakuočių kiekius ir išmokų sumas.</li>
          <li>Surinkėjams: vardą, telefoną, el. paštą, darbo zoną ir IBAN.</li>
        </ul>
        <p>Banko kortelių duomenų nerenkame ir nesaugome.</p>

        <h2>Kam juos naudojame</h2>
        <p>
          Tik paslaugai teikti: organizuoti taros paėmimą, apskaičiuoti ir pervesti užstato dalis bei susisiekti su jumis dėl paslaugos.
          Duomenų neparduodame ir neperduodame reklamos tikslais.
        </p>

        <h2>Kaip saugome</h2>
        <p>
          Duomenys laikomi pas patikimus debesijos paslaugų teikėjus. Banko sąskaitų numeriai duomenų bazėje šifruojami, o slaptažodžiai
          saugomi tik kaip negrįžtamos maišos. Prieigą prie duomenų turi tik PriduotiTara administratorius.
        </p>

        <h2>Jūsų teisės</h2>
        <p>
          Galite bet kada paprašyti pateikti, ištaisyti ar ištrinti savo duomenis, parašę{' '}
          <a href="mailto:info@priduotitara.lt">info@priduotitara.lt</a>. Gavėjus ir jų IBAN klientas gali keisti pats paskyros
          nustatymuose.
        </p>

        <h2>Paslaugos sąlygos bandomuoju etapu</h2>
        <ul className="list-disc pl-5">
          <li>Paslauga verslui nemokama. Užstatas už priduotą tarą dalijamas 50/50 tarp surinkėjo ir kliento.</li>
          <li>Kliento dalis pervedama kartą per mėnesį kliento nurodytiems gavėjams, kai klientas patvirtina pasidalijimą.</li>
          <li>Galite nutraukti naudojimąsi bet kada, parašę mums.</li>
        </ul>

        <p className="mt-6">
          <Link to="/">← Grįžti į pradžią</Link>
        </p>
      </main>
    </div>
  );
}
