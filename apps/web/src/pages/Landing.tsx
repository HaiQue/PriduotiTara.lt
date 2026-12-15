import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { Check } from 'lucide-react';
import '@fontsource-variable/archivo/wdth.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/600.css';
import { BUSINESS_TYPES, VOLUME_OPTIONS, formatEur } from '@priduotitara/shared';
import { Logo } from '../components/Logo';
import { Button, Field, Input, Select } from '../components/ui';
import { api, ApiError } from '../lib/api';
import { useMe, homeFor } from '../lib/auth';
import { useApiForm } from '../lib/form';

const benefits = [
  ['Vietos sandėlyje', 'Maišai su buteliais nebestovi prie galinių durų ar sandėlyje. Kai jų prisikaupia, kviečiate surinkėją.'],
  ['Darbuotojų laiko', 'Niekam nebereikia po pamainos vežti taros į parduotuvę ir stovėti prie taromato.'],
  [
    'Pinigų komandai',
    'Jūsų pusę užstato padalijame darbuotojams: po lygiai arba jūsų nurodytais procentais. Kiekvienas gauna pervedimą į savo sąskaitą.',
  ],
];

/** Maršruto sustojimai: tara keliauja nuo jūsų durų iki darbuotojų sąskaitų. */
const route = [
  ['Jūsų sandėlis', 'Paskyroje pažymite, kiek maišų paruošta ir kada patogu juos paimti.'],
  ['Surinkėjas', 'Užsakymą priskiriame surinkėjui. Matote, kas atvyks ir kokia užsakymo būsena.'],
  ['Taromatas', 'Tara priduodama. Paskyroje matote pakuočių skaičių, sumą ir kvito numerį.'],
  ['Darbuotojų sąskaitos', 'Kartą per mėnesį jūsų pusę užstato pervedame darbuotojams taip, kaip nurodėte.'],
];

const faq = [
  ['Kiek tai kainuoja?', 'Verslui nieko nekainuoja. Surinkėjo darbas apmokamas iš užstato: jis pasilieka pusę.'],
  ['Kaip žinoti, kiek tikrai priduota?', 'Prie kiekvieno paėmimo paskyroje matote pakuočių skaičių, sumą ir taromato kvito numerį.'],
  ['Ar pinigus galima padalinti darbuotojams?', 'Taip. Nurodote, kam ir kokia dalimi, o mes pervedame kiekvienam atskirai.'],
  ['Turime kelis padalinius. Ar tinka?', 'Taip. Vienoje paskyroje matote visus padalinius, kiekvienas turi savo gavėjus ir pasidalijimą.'],
];

/** Pavyzdinis kvitas: 1 000 pakuočių, padalinta 4 darbuotojams. */
const receiptLines = [
  ['Plastikas', 412],
  ['Skardinės', 388],
  ['Stiklas', 200],
] as const;
const team = ['Ieva', 'Tomas', 'Rūta', 'Domas'];

function Receipt() {
  const total = receiptLines.reduce((s, [, n]) => s + n, 0);
  const row = 'flex justify-between gap-4';
  return (
    <figure className="relative mx-auto w-full max-w-[340px]" aria-label="Pavyzdinis paėmimo kvitas">
      {/* Spausdintuvo anga */}
      <div aria-hidden className="relative z-10 h-4 rounded-full bg-stiklas-tamsus shadow-[inset_0_-3px_0_rgba(0,0,0,.35)]" />
      <div className="-mt-2 overflow-hidden px-3">
        <div className="receipt-print receipt-edge bg-popierius px-6 pt-7 pb-10 font-receipt text-[13px] leading-[1.7] text-[#2b2f2c] shadow-[0_18px_30px_-18px_rgba(14,59,44,.45)]">
          <p className="text-center font-semibold">PriduotiTara</p>
          <p className="text-center">Paėmimas Nr. 12</p>
          <p className="mb-3 text-center">2027-01-28 18:42</p>
          {receiptLines.map(([name, n]) => (
            <p key={name} className={row}>
              <span>
                {name} {n} × 0,10
              </span>
              <span>{formatEur(n * 10).replace(' €', '')}</span>
            </p>
          ))}
          <p aria-hidden className="my-2 overflow-hidden whitespace-nowrap">
            ----------------------------------------
          </p>
          <p className={`${row} font-semibold`}>
            <span>Viso {total} vnt.</span>
            <span>{formatEur(total * 10)}</span>
          </p>
          <p aria-hidden className="my-2 overflow-hidden whitespace-nowrap">
            ----------------------------------------
          </p>
          <p className={row}>
            <span>Surinkėjui</span>
            <span>{formatEur(total * 5)}</span>
          </p>
          <p className={`${row} font-semibold`}>
            <span>Jūsų komandai</span>
            <span>{formatEur(total * 5)}</span>
          </p>
          {team.map((n) => (
            <p key={n} className={`${row} pl-4`}>
              <span>{n}</span>
              <span>{formatEur((total * 5) / team.length).replace(' €', '')}</span>
            </p>
          ))}
          <p className="mt-4 text-center text-[12px]">Pavyzdys. Tikrus kvitus matysite paskyroje.</p>
        </div>
      </div>
    </figure>
  );
}

function Calculator() {
  const [perWeek, setPerWeek] = useState(250);
  const [people, setPeople] = useState(4);
  // 0,10 € užstatas, pusė (5 ct) komandai; mėnuo = 52/12 savaitės.
  const monthCents = Math.round((perWeek * 52 * 5) / 12);
  const perPersonCents = Math.floor(monthCents / people);
  const slider = 'h-2 w-full cursor-pointer appearance-auto accent-stiklas';
  return (
    <div className="grid gap-10 md:grid-cols-[1fr_1fr] md:items-center">
      <div className="flex flex-col gap-7">
        <label className="flex flex-col gap-2">
          <span className="flex items-baseline justify-between gap-4 text-[17px]">
            Pakuočių per savaitę
            <output className="font-archivo text-2xl font-bold tabular [font-stretch:118%]">{perWeek}</output>
          </span>
          <input
            type="range"
            min={50}
            max={2000}
            step={10}
            value={perWeek}
            onChange={(e) => setPerWeek(Number(e.target.value))}
            className={slider}
          />
        </label>
        <label className="flex flex-col gap-2">
          <span className="flex items-baseline justify-between gap-4 text-[17px]">
            Kiek žmonių dalijasi
            <output className="font-archivo text-2xl font-bold tabular [font-stretch:118%]">{people}</output>
          </span>
          <input type="range" min={1} max={15} value={people} onChange={(e) => setPeople(Number(e.target.value))} className={slider} />
        </label>
      </div>
      <p className="text-[19px] leading-relaxed text-body" aria-live="polite">
        Per mėnesį jūsų komanda gautų apie{' '}
        <strong className="font-archivo text-[40px] leading-none font-extrabold text-stiklas-tamsus tabular [font-stretch:118%]">
          {formatEur(monthCents)}
        </strong>
        , t. y. po {formatEur(perPersonCents)} kiekvienam. Skaičiuojame 0,10 € užstatą už pakuotę, pusė jo atitenka jums.
      </p>
    </div>
  );
}

function CollectorForm() {
  const [open, setOpen] = useState(false);
  const { form, set, errors, state, submit, formError } = useApiForm({ name: '', phone: '', email: '', area: '' });
  if (state === 'sent') {
    return (
      <p role="status" className="flex items-center gap-2.5 rounded-lg bg-popierius px-5 py-4 font-semibold text-stiklas-tamsus">
        <Check className="size-5 text-stiklas" aria-hidden /> Ačiū! Paskambinsime per kelias dienas.
      </p>
    );
  }
  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-[52px] items-center rounded-lg bg-stiklas-tamsus px-6 text-base font-bold text-white hover:bg-stiklas"
      >
        Tapti surinkėju
      </button>
    );
  }
  return (
    <form
      onSubmit={submit((f) => api.post('/public/collectors', f))}
      noValidate
      aria-label="Surinkėjo anketa"
      className="grid w-full grid-cols-1 gap-3 rounded-lg bg-popierius p-5 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1fr_auto] lg:items-end"
    >
      <Field label="Vardas" error={errors.name}>
        {(id) => <Input id={id} required value={form.name} onChange={set('name')} autoComplete="name" />}
      </Field>
      <Field label="Telefonas" error={errors.phone}>
        {(id) => <Input id={id} type="tel" required value={form.phone} onChange={set('phone')} placeholder="+370" autoComplete="tel" />}
      </Field>
      <Field label="El. paštas (nebūtinas)" error={errors.email}>
        {(id) => <Input id={id} type="email" value={form.email} onChange={set('email')} autoComplete="email" />}
      </Field>
      <Field label="Rajonas" error={errors.area}>
        {(id) => <Input id={id} value={form.area} onChange={set('area')} placeholder="pvz. Senamiestis" />}
      </Field>
      <Button type="submit" loading={state === 'sending'} className="h-11">
        Siųsti
      </Button>
      {formError && (
        <p role="alert" className="text-sm text-danger-fg sm:col-span-2 lg:col-span-5">
          {formError}
        </p>
      )}
    </form>
  );
}

function LeadForm() {
  const [form, setForm] = useState({
    company: '',
    contact: '',
    phone: '',
    email: '',
    businessType: BUSINESS_TYPES[0] as string,
    volume: VOLUME_OPTIONS[0] as string,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setState('sending');
    setErrors({});
    try {
      await api.post('/public/leads', form);
      setState('sent');
    } catch (err) {
      setState('error');
      if (err instanceof ApiError && err.issues) setErrors(Object.fromEntries(err.issues.map((i) => [i.path, i.message])));
      setMessage(err instanceof Error ? err.message : 'Klaida');
    }
  }

  if (state === 'sent') {
    return (
      <div role="status" className="flex flex-col items-start gap-4 rounded-lg bg-popierius p-8 text-ink">
        <span className="flex size-12 items-center justify-center rounded-full bg-aliuminis text-stiklas">
          <Check aria-hidden />
        </span>
        <h3 className="text-2xl font-bold">Ačiū! Paraiška gauta.</h3>
        <p className="text-body">Susisieksime per 2 darbo dienas ir suderinsime bandomojo paėmimo laiką.</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="flex min-w-0 flex-col gap-4 rounded-lg bg-popierius p-6 text-ink sm:p-8">
      <Field label="Įmonės / vietos pavadinimas" error={errors.company}>
        {(id) => <Input id={id} required value={form.company} onChange={set('company')} placeholder="pvz. Baras „Kiemas“" />}
      </Field>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Kontaktinis asmuo" error={errors.contact}>
          {(id) => <Input id={id} required value={form.contact} onChange={set('contact')} placeholder="Vardas" autoComplete="name" />}
        </Field>
        <Field label="Telefonas" error={errors.phone}>
          {(id) => <Input id={id} type="tel" value={form.phone} onChange={set('phone')} placeholder="+370" autoComplete="tel" />}
        </Field>
      </div>
      <Field label="El. paštas" error={errors.email}>
        {(id) => (
          <Input
            id={id}
            type="email"
            required
            value={form.email}
            onChange={set('email')}
            placeholder="vardas@imone.lt"
            autoComplete="email"
          />
        )}
      </Field>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Verslo tipas">
          {(id) => (
            <Select id={id} value={form.businessType} onChange={set('businessType')}>
              {BUSINESS_TYPES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Tara per savaitę">
          {(id) => (
            <Select id={id} value={form.volume} onChange={set('volume')}>
              {VOLUME_OPTIONS.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </Select>
          )}
        </Field>
      </div>
      {state === 'error' && !Object.keys(errors).length && (
        <p role="alert" className="text-sm text-danger-fg">
          {message}
        </p>
      )}
      <Button type="submit" size="lg" loading={state === 'sending'} className="h-[54px] text-base">
        Noriu išbandyti
      </Button>
      <span className="text-[13px] text-muted">Susisieksime per 2 darbo dienas. Duomenis naudojame tik susisiekti su jumis.</span>
    </form>
  );
}

export function Landing() {
  const { data: me } = useMe();
  const wrap = 'mx-auto max-w-[1160px] px-5 sm:px-8';
  return (
    <div className="landing bg-aliuminis font-archivo text-ink">
      <header className={`${wrap} flex min-h-[76px] flex-wrap items-center gap-x-8 gap-y-3 py-4`}>
        <Logo />
        <nav aria-label="Puslapio skyriai" className="hidden flex-1 gap-6 text-[15px] md:flex">
          {[
            ['#kaip', 'Kaip veikia'],
            ['#pinigai', 'Kiek uždirbsite'],
            ['#surinkejams', 'Surinkėjams'],
            ['#duk', 'Klausimai'],
          ].map(([href, label]) => (
            <a key={href} href={href} className="text-body no-underline hover:text-stiklas-tamsus hover:underline">
              {label}
            </a>
          ))}
        </nav>
        <div className="ml-auto flex gap-2.5 md:ml-0">
          <Link
            to={me ? homeFor(me.role) : '/prisijungti'}
            className="flex h-11 items-center rounded-lg px-4 text-[15px] font-semibold text-stiklas-tamsus no-underline hover:bg-aliuminis-tamsus/50"
          >
            {me ? 'Mano paskyra' : 'Prisijungti'}
          </Link>
          {!me && (
            <Link
              to="/registracija"
              className="flex h-11 items-center rounded-lg bg-stiklas-tamsus px-[18px] text-[15px] font-bold text-white no-underline hover:bg-stiklas"
            >
              Registruotis
            </Link>
          )}
        </div>
      </header>

      <section className={`${wrap} grid items-start gap-12 pt-10 pb-24 md:grid-cols-[1.45fr_1fr] md:pt-16`}>
        <div className="flex flex-col gap-7">
          <h1 className="text-[46px] leading-[0.98] text-stiklas-tamsus sm:text-[60px] lg:text-[66px] font-black [font-stretch:125%]">
            Taros maišus išvešime mes
          </h1>
          <p className="max-w-[34em] text-[19px] leading-relaxed text-body">
            Restoranams, barams, kavinėms ir biurams Vilniuje. Užsakote paėmimą, surinkėjas paima butelius bei skardines ir priduoda juos į
            taromatą. Pusę užstato kartą per mėnesį pervedame jūsų darbuotojams.
          </p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <Link
              to="/registracija"
              className="flex h-[56px] items-center rounded-lg bg-stiklas-tamsus px-7 text-[17px] font-bold text-white no-underline hover:bg-stiklas"
            >
              Registruoti savo verslą
            </Link>
            <a href="#kaip" className="text-[17px] font-semibold text-stiklas-tamsus underline-offset-4 hover:underline">
              Kaip tai veikia
            </a>
          </div>
          <p className="text-[15px] text-muted">Bandomasis etapas prasideda 2027 m. sausį. Verslui nemokama, nutraukti galite bet kada.</p>
        </div>
        <Receipt />
      </section>

      <section id="nauda" aria-labelledby="nauda-h" className="bg-popierius">
        <div className={`${wrap} py-20`}>
          <h2 id="nauda-h" className="mb-10 text-[34px] leading-tight text-stiklas-tamsus sm:text-[44px]">
            Ką gaunate
          </h2>
          <dl className="divide-y divide-aliuminis-tamsus border-y border-aliuminis-tamsus">
            {benefits.map(([term, text]) => (
              <div key={term} className="grid gap-2 py-7 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-10">
                <dt className="text-[24px] font-extrabold text-stiklas-tamsus [font-stretch:118%]">{term}</dt>
                <dd className="max-w-[36em] text-[17px] leading-relaxed text-body">{text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section id="kaip" aria-labelledby="kaip-h" className={`${wrap} py-24`}>
        <h2 id="kaip-h" className="mb-14 text-[34px] leading-tight text-stiklas-tamsus sm:text-[44px]">
          Kaip tai veikia
        </h2>
        {/* Maršrutas: vertikalus telefone, horizontalus kompiuteryje */}
        <ol className="relative grid gap-10 md:grid-cols-4 md:gap-8">
          <span
            aria-hidden
            className="absolute top-2 bottom-2 left-[9px] w-[3px] rounded-full bg-stiklas md:top-[9px] md:right-[12%] md:bottom-auto md:left-2 md:h-[3px] md:w-auto"
          />
          {route.map(([stop, text], i) => (
            <li key={stop} className="relative flex flex-col gap-2 pl-10 md:pt-10 md:pl-0">
              <span
                aria-hidden
                className={`absolute top-0 left-0 size-[21px] rounded-full border-[3px] border-stiklas ${
                  i === route.length - 1 ? 'bg-liemene' : 'bg-aliuminis'
                }`}
              />
              <h3 className="text-[21px] text-stiklas-tamsus">{stop}</h3>
              <p className="text-[16px] leading-relaxed text-body">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="pinigai" aria-labelledby="pinigai-h" className="bg-popierius">
        <div className={`${wrap} py-20`}>
          <h2 id="pinigai-h" className="mb-10 text-[34px] leading-tight text-stiklas-tamsus sm:text-[44px]">
            Kiek gaus jūsų komanda
          </h2>
          <Calculator />
        </div>
      </section>

      <section id="surinkejams" aria-labelledby="surinkejams-h" className="bg-liemene">
        <div className={`${wrap} flex flex-wrap items-center justify-between gap-8 py-16`}>
          <div className="max-w-[36em]">
            <h2 id="surinkejams-h" className="mb-2 text-[30px] leading-tight text-stiklas-tamsus sm:text-[36px]">
              Norite būti surinkėju?
            </h2>
            <p className="text-[17px] leading-relaxed text-[#3a3410]">
              Dirbate tada, kai jums patogu. Už kiekvieną priduotą pakuotę gaunate 0,05 €, t. y. pusę užstato. Palikite kontaktus ir
              paskambinsime.
            </p>
          </div>
          <CollectorForm />
        </div>
      </section>

      <section id="pilotas" aria-labelledby="pilotas-h" className="bg-stiklas-tamsus text-white">
        <div className={`${wrap} grid gap-12 py-24 md:grid-cols-2`}>
          <div className="flex flex-col gap-5">
            <h2 id="pilotas-h" className="text-[36px] leading-[1.05] sm:text-[48px]">
              Bandomasis etapas
            </h2>
            <p className="max-w-[32em] text-[17px] leading-relaxed text-[#cfe0d8]">
              Nuo 2027 m. sausio pradedame Vilniuje su keliais restoranais ir barais. Galite išbandyti viename savo padalinyje.
            </p>
            <ul className="flex flex-col gap-3 text-[16px]">
              {[
                'Pirmą paėmimą suderiname kartu ir parodome komandai, kaip viskas veikia',
                'Pastabas rašote tiesiai kūrėjui, programą taisome pagal jas',
                'Verslui nemokama, nutraukti galite bet kada',
              ].map((x) => (
                <li key={x} className="flex gap-3">
                  <Check className="mt-0.5 size-5 shrink-0 text-liemene" aria-hidden />
                  {x}
                </li>
              ))}
            </ul>
            <Link
              to="/registracija"
              className="mt-3 flex h-[56px] items-center self-start rounded-lg bg-liemene px-7 text-[17px] font-bold text-stiklas-tamsus no-underline hover:brightness-95"
            >
              Registruotis dabar
            </Link>
            <p className="text-[15px] text-[#cfe0d8]">Paskyrą patvirtiname per 1 darbo dieną.</p>
          </div>
          <div className="flex flex-col gap-3">
            <p className="text-[17px] text-[#cfe0d8]">Norite pirma pasikalbėti? Palikite kontaktus ir paskambinsime.</p>
            <LeadForm />
          </div>
        </div>
      </section>

      <section id="duk" aria-labelledby="duk-h" className={`${wrap} py-24`}>
        <div className="mx-auto max-w-[760px]">
          <h2 id="duk-h" className="mb-8 text-[34px] leading-tight text-stiklas-tamsus sm:text-[44px]">
            Klausimai
          </h2>
          <div className="border-t border-aliuminis-tamsus">
            {faq.map(([q, a], i) => (
              <details key={q} open={i === 0} className="group border-b border-aliuminis-tamsus py-5">
                <summary className="cursor-pointer list-none text-[19px] font-bold text-stiklas-tamsus [&::-webkit-details-marker]:hidden">
                  <span className="mr-3 inline-block transition-transform group-open:rotate-45" aria-hidden>
                    +
                  </span>
                  {q}
                </summary>
                <p className="mt-3 max-w-[36em] pl-7 text-[17px] leading-relaxed text-body">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <footer className="bg-stiklas-tamsus text-[#cfe0d8]">
        <div className={`${wrap} flex flex-wrap items-center justify-between gap-4 py-10 text-[15px]`}>
          <span className="font-bold text-white">PriduotiTara.lt, Vilnius</span>
          <a className="text-[#cfe0d8]" href="mailto:info@priduotitara.lt">
            info@priduotitara.lt
          </a>
          <Link className="text-[#cfe0d8]" to="/privatumas">
            Privatumo politika
          </Link>
        </div>
      </footer>
    </div>
  );
}
