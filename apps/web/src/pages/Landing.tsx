import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { Check } from 'lucide-react';
import { BUSINESS_TYPES, VOLUME_OPTIONS } from '@priduotitara/shared';
import { Logo } from '../components/Logo';
import { Button, Field, Input, Select, cx } from '../components/ui';
import { api, ApiError } from '../lib/api';
import { useMe, homeFor } from '../lib/auth';
import { useApiForm } from '../lib/form';

const benefits = [
  {
    title: 'Vietos sandėlyje',
    text: 'Maišai su buteliais nebestovi prie galinių durų ar sandėlyje. Kai jų prisikaupia, kviečiate surinkėją.',
  },
  {
    title: 'Darbuotojų laiko',
    text: 'Niekam nebereikia po pamainos vežti taros į parduotuvę ir stovėti prie taromato.',
  },
  {
    title: 'Pinigų komandai',
    text: 'Jūsų pusę užstato padalijame darbuotojams: po lygiai arba jūsų nurodytais procentais. Kiekvienas gauna pervedimą į savo sąskaitą.',
    dark: true,
  },
];

const steps = [
  ['Užsakote', 'Paskyroje pažymite, kiek maišų paruošta ir kada patogu juos paimti.'],
  ['Atvyksta surinkėjas', 'Užsakymą priskiriame surinkėjui. Paskyroje matote, kas atvyks ir kokia užsakymo būsena.'],
  ['Tara priduodama', 'Surinkėjas priduoda tarą į taromatą. Paskyroje matote pakuočių skaičių, sumą ir kvito numerį.'],
  ['Komanda gauna pinigus', 'Kartą per mėnesį jūsų pusę užstato pervedame darbuotojams taip, kaip nurodėte.'],
];

const faq = [
  ['Kiek tai kainuoja?', 'Verslui nieko nekainuoja. Surinkėjo darbas apmokamas iš užstato: jis pasilieka pusę.'],
  ['Kaip žinoti, kiek tikrai priduota?', 'Prie kiekvieno paėmimo paskyroje matote pakuočių skaičių, sumą ir taromato kvito numerį.'],
  ['Ar pinigus galima padalinti darbuotojams?', 'Taip. Nurodote, kam ir kokia dalimi, o mes pervedame kiekvienam atskirai.'],
  ['Turime kelis padalinius. Ar tinka?', 'Taip. Vienoje paskyroje matote visus padalinius, kiekvienas turi savo gavėjus ir pasidalijimą.'],
];

function CollectorForm() {
  const [open, setOpen] = useState(false);
  const { form, set, errors, state, submit, formError } = useApiForm({ name: '', phone: '', email: '', area: '' });
  if (state === 'sent') {
    return (
      <p role="status" className="flex items-center gap-2.5 rounded-xl bg-white px-5 py-4 font-semibold text-forest">
        <Check className="size-5 text-brand" aria-hidden /> Ačiū! Paskambinsime per kelias dienas.
      </p>
    );
  }
  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-[52px] items-center rounded-xl bg-forest px-6 text-base font-bold text-white"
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
      className="grid w-full grid-cols-1 gap-3 rounded-2xl bg-white p-5 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1fr_auto] lg:items-end"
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
      <div role="status" className="flex flex-[1_1_440px] flex-col items-start gap-4 rounded-[20px] bg-white p-8 text-ink">
        <span className="flex size-12 items-center justify-center rounded-full bg-mint-soft text-brand">
          <Check aria-hidden />
        </span>
        <h3 className="text-2xl font-bold">Ačiū! Paraiška gauta.</h3>
        <p className="text-body">Susisieksime per 2 darbo dienas ir suderinsime bandomojo paėmimo laiką.</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="flex min-w-0 flex-[1_1_440px] flex-col gap-4 rounded-[20px] bg-white p-6 text-ink sm:p-8">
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
  return (
    <div className="bg-ground text-ink">
      <header className="bg-forest">
        <div className="mx-auto flex min-h-[76px] max-w-[1200px] flex-wrap items-center gap-6 px-5 py-3 sm:px-8">
          <Logo dark />
          <nav aria-label="Puslapio skyriai" className="hidden flex-1 justify-center gap-1 md:flex">
            {[
              ['#kaip', 'Kaip veikia'],
              ['#nauda', 'Nauda verslui'],
              ['#surinkejams', 'Surinkėjams'],
              ['#duk', 'DUK'],
            ].map(([href, label]) => (
              <a key={href} href={href} className="px-3.5 py-2.5 text-[15px] text-forest-text no-underline hover:text-white">
                {label}
              </a>
            ))}
          </nav>
          <div className="ml-auto flex gap-2.5 md:ml-0">
            <Link
              to={me ? homeFor(me.role) : '/prisijungti'}
              className="flex h-11 items-center rounded-[10px] border border-[#3A5E51] px-4 text-[15px] font-semibold text-white no-underline"
            >
              {me ? 'Mano paskyra' : 'Prisijungti'}
            </Link>
            {!me && (
              <Link
                to="/registracija"
                className="flex h-11 items-center rounded-[10px] bg-mint px-[18px] text-[15px] font-bold text-forest no-underline"
              >
                Registruotis
              </Link>
            )}
          </div>
        </div>
      </header>

      <section className="overflow-hidden bg-forest text-white">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-14 px-5 pt-[72px] pb-24 sm:px-8">
          <div className="flex min-w-0 flex-[1_1_480px] flex-col gap-6">
            <span className="self-start rounded-full bg-forest-2 px-3 py-1.5 text-sm font-semibold text-[#7FE0B4]">
              Vilnius · bandomasis etapas nuo 2027 m. sausio
            </span>
            <h1 className="text-[44px] leading-[1.04] font-bold tracking-[-0.03em] sm:text-[60px]">Taros maišus išvešime mes</h1>
            <p className="max-w-[540px] text-[19px] leading-relaxed text-[#C9D8D0]">
              Restoranams, barams, kavinėms ir biurams. Užsakote paėmimą, surinkėjas paima butelius bei skardines ir priduoda juos į
              taromatą. Pusę užstato kartą per mėnesį pervedame jūsų darbuotojams.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                to="/registracija"
                className="flex h-[54px] items-center rounded-xl bg-mint px-[26px] text-base font-bold text-forest no-underline"
              >
                Registruoti savo verslą
              </Link>
              <a
                href="#kaip"
                className="flex h-[54px] items-center rounded-xl border border-[#3A5E51] px-[22px] text-base font-semibold text-white no-underline"
              >
                Kaip tai veikia
              </a>
            </div>
            <p className="text-sm text-forest-muted">Verslui nemokama. Nutraukti galite bet kada.</p>
          </div>
          <div aria-hidden className="relative hidden min-h-[470px] min-w-0 flex-[1_1_420px] sm:block">
            <div className="absolute top-0 right-0 flex w-[340px] flex-col gap-3.5 rounded-[20px] bg-white p-[22px] text-ink shadow-[0_24px_60px_rgba(0,0,0,.35)]">
              <span className="font-display text-lg font-bold">Užsakyti paėmimą</span>
              <span className="text-[13px] text-muted">Kiek maišų paruošta?</span>
              <div className="flex gap-1.5 text-[13px]">
                <span className="rounded-lg border border-line px-3 py-2">1–3</span>
                <span className="rounded-lg bg-brand px-3 py-2 font-bold text-white">4–6 maišai</span>
                <span className="rounded-lg border border-line px-3 py-2">7–10</span>
              </div>
              <span className="text-[13px] text-muted">Kada paimti?</span>
              <div className="flex gap-1.5 text-[13px]">
                <span className="rounded-lg bg-brand px-3 py-2 font-bold text-white">Kuo greičiau</span>
                <span className="rounded-lg border border-line px-3 py-2">Šiandien 16–18 val.</span>
              </div>
              <span className="flex h-11 items-center justify-center rounded-[10px] bg-forest text-sm font-bold text-white">
                Kviesti surinkėją
              </span>
            </div>
            <div className="absolute top-[300px] left-0 flex w-[300px] flex-col gap-3 rounded-[20px] bg-white p-5 text-ink shadow-[0_24px_60px_rgba(0,0,0,.35)]">
              <span className="text-[13px] font-semibold text-muted">Pavyzdys: mėnesio išmoka komandai</span>
              <span className="font-display text-[34px] font-bold text-brand">62,00 €</span>
              <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-full">
                <span className="flex-1 bg-brand" />
                <span className="flex-1 bg-mint" />
                <span className="flex-1 bg-[#7FE0B4]" />
                <span className="flex-1 bg-mint-line" />
              </div>
              <span className="text-[13px] text-muted">Padalinta 4 darbuotojams po 15,50 €</span>
            </div>
          </div>
        </div>
      </section>

      <section id="nauda" className="mx-auto flex max-w-[1200px] flex-col gap-10 px-5 pt-24 pb-12 sm:px-8">
        <h2 className="text-[34px] leading-[1.1] font-bold tracking-tight sm:text-[42px]">Ką gaunate</h2>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(280px,1fr))] gap-5">
          {benefits.map(({ title, text, dark }) => (
            <div
              key={title}
              className={cx('flex flex-col gap-3 rounded-[18px] p-7', dark ? 'bg-forest text-white' : 'border border-line bg-white')}
            >
              <h3 className="font-sans text-[19px] font-bold">{title}</h3>
              <p className={cx('text-[15px] leading-relaxed', dark ? 'text-[#C9D8D0]' : 'text-body')}>{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="kaip" className="mx-auto flex max-w-[1200px] flex-col gap-10 px-5 pt-12 pb-24 sm:px-8">
        <h2 className="text-[34px] leading-[1.1] font-bold tracking-tight sm:text-[42px]">Kaip tai veikia</h2>
        <ol className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-5">
          {steps.map(([title, text], i) => (
            <li key={title} className="flex flex-col gap-3 border-t-[3px] border-brand pt-5">
              <h3 className="font-sans text-[19px] font-bold">
                <span className="text-brand">{i + 1}.</span> {title}
              </h3>
              <p className="text-[15px] leading-relaxed text-body">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="border-y border-line bg-white">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-14 px-5 py-[88px] sm:px-8">
          <div className="flex min-w-0 flex-[1_1_420px] flex-col gap-[18px]">
            <h2 className="text-[34px] leading-[1.1] font-bold tracking-tight sm:text-[40px]">Kiek tai pinigų</h2>
            <p className="text-[17px] leading-relaxed text-body">
              Už kiekvieną butelį ar skardinę su užstato ženklu taromatas grąžina 0,10 €. Pusę pasilieka surinkėjas už savo darbą, kitą pusę
              gauna jūsų komanda.
            </p>
          </div>
          <div className="flex min-w-0 flex-[1_1_440px] flex-col gap-[18px] rounded-[20px] bg-ground p-7">
            <span className="text-sm font-semibold text-muted">Pavyzdys: 1 000 pakuočių per mėnesį</span>
            <span className="font-display text-[44px] font-bold">
              100,00 € <span className="text-lg font-medium text-muted">užstato</span>
            </span>
            <div className="flex h-[18px] gap-[3px] overflow-hidden rounded-full" aria-hidden>
              <span className="flex-1 bg-forest" />
              <span className="flex-1 bg-mint" />
            </div>
            <dl className="flex flex-col gap-2.5 text-[15px]">
              <div className="flex items-center gap-2.5">
                <span className="size-3 rounded-[3px] bg-forest" aria-hidden />
                <dt className="flex-1">Surinkėjui</dt>
                <dd className="font-bold">50,00 €</dd>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="size-3 rounded-[3px] bg-mint" aria-hidden />
                <dt className="flex-1">Jūsų komandai</dt>
                <dd className="font-bold">50,00 €</dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      <section id="surinkejams" className="mx-auto max-w-[1200px] px-5 py-[72px] sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-6 rounded-3xl bg-mint-soft p-8 sm:p-10">
          <div className="min-w-0 flex-[1_1_480px]">
            <h2 className="mb-2 text-[30px] font-bold text-forest">Norite būti surinkėju?</h2>
            <p className="text-[17px] leading-relaxed text-[#24443A]">
              Dirbate tada, kai jums patogu. Už kiekvieną priduotą pakuotę gaunate 0,05 €, t. y. pusę užstato. Palikite kontaktus ir
              paskambinsime.
            </p>
          </div>
          <CollectorForm />
        </div>
      </section>

      <section id="pilotas" className="bg-forest text-white">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-start gap-14 px-5 py-24 sm:px-8">
          <div className="flex min-w-0 flex-[1_1_400px] flex-col gap-5">
            <h2 className="text-[36px] leading-[1.08] font-bold tracking-tight sm:text-[44px]">Bandomasis etapas</h2>
            <p className="text-[17px] leading-relaxed text-[#C9D8D0]">
              Nuo 2027 m. sausio pradedame Vilniuje su keliais restoranais ir barais. Galite išbandyti viename savo padalinyje.
            </p>
            <ul className="flex flex-col gap-3 text-base">
              {[
                'Pirmą paėmimą suderiname kartu ir parodome komandai, kaip viskas veikia',
                'Pastabas rašote tiesiai kūrėjui, programą taisome pagal jas',
                'Verslui nemokama, nutraukti galite bet kada',
              ].map((x) => (
                <li key={x} className="flex items-center gap-2.5">
                  <Check className="size-5 shrink-0 text-mint" aria-hidden />
                  {x}
                </li>
              ))}
            </ul>
          </div>
          <div className="flex min-w-0 flex-[1_1_440px] flex-col gap-4">
            <Link
              to="/registracija"
              className="flex items-center justify-between gap-4 rounded-[20px] bg-mint px-6 py-5 text-forest no-underline"
            >
              <span>
                <strong className="block text-lg">Norite pradėti iš karto?</strong>
                <span className="text-sm">Užsiregistruokite. Paskyrą patvirtiname per 1 darbo dieną.</span>
              </span>
              <span className="shrink-0 rounded-xl bg-forest px-4 py-2.5 font-bold text-white">Registruotis</span>
            </Link>
            <p className="text-center text-sm text-forest-muted">Arba palikite kontaktus ir paskambinsime</p>
            <LeadForm />
          </div>
        </div>
      </section>

      <section id="duk" className="mx-auto flex max-w-[880px] flex-col gap-3 px-5 py-24 sm:px-8">
        <h2 className="mb-5 text-center text-[40px] font-bold tracking-tight">Dažni klausimai</h2>
        {faq.map(([q, a], i) => (
          <details key={q} open={i === 0} className="rounded-[14px] border border-line bg-white px-6 py-5">
            <summary className="cursor-pointer text-[17px] font-semibold">{q}</summary>
            <p className="mt-3 text-[15px] leading-relaxed text-body">{a}</p>
          </details>
        ))}
      </section>

      <footer className="bg-forest text-forest-muted">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-5 py-10 text-sm sm:px-8">
          <span className="font-display text-lg font-bold text-white">PriduotiTara.lt</span>
          <span>
            Vilnius ·{' '}
            <a className="text-forest-muted" href="mailto:info@priduotitara.lt">
              info@priduotitara.lt
            </a>
          </span>
          <span>
            <Link className="text-forest-muted" to="/privatumas">
              Privatumo politika
            </Link>{' '}
            · © {new Date().getFullYear()} PriduotiTara
          </span>
        </div>
      </footer>
    </div>
  );
}
