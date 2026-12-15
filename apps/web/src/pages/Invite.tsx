import { useState, type FormEvent } from 'react';
import { useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { Lock, Check } from 'lucide-react';
import { isValidIban } from '@priduotitara/shared';
import { Logo } from '../components/Logo';
import { Button, Field, Input, Spinner, ErrorBox } from '../components/ui';
import { api } from '../lib/api';

/** Darbuotojas pats įveda savo IBAN per nuorodą, kurią gavo iš administratoriaus. */
export function Invite() {
  const { token = '' } = useParams();
  const q = useQuery({
    queryKey: ['invite', token],
    queryFn: () => api.get<{ name: string; businessName: string }>(`/public/invite/${encodeURIComponent(token)}`),
    retry: false,
  });
  const [iban, setIban] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!isValidIban(iban)) return setError('Patikrinkite IBAN – jis neteisingas');
    setLoading(true);
    setError('');
    try {
      await api.post(`/public/invite/${encodeURIComponent(token)}`, { iban });
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Klaida');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-8 bg-ground px-5 py-12">
      <Logo />
      <div className="w-full max-w-[440px] rounded-[20px] border border-line bg-white p-8">
        {q.isLoading ? (
          <Spinner />
        ) : q.error ? (
          <ErrorBox error={q.error} />
        ) : done ? (
          <div role="status" className="flex flex-col gap-3">
            <span className="flex size-12 items-center justify-center rounded-full bg-mint-soft text-brand">
              <Check aria-hidden />
            </span>
            <h1 className="text-2xl font-bold">Ačiū, {q.data!.name.split(' ')[0]}!</h1>
            <p className="text-body">Jūsų sąskaita išsaugota. Išmokas gausite po kiekvieno mėnesio pabaigos.</p>
          </div>
        ) : (
          <form onSubmit={submit} className="flex flex-col gap-4">
            <h1 className="text-2xl font-bold">Sveiki, {q.data!.name.split(' ')[0]}!</h1>
            <p className="text-[15px] text-body">
              <strong>{q.data!.businessName}</strong> įtraukė jus į taros užstato pasidalijimą. Įveskite banko sąskaitą, į kurią pervesime
              jūsų dalį.
            </p>
            <Field label="Banko sąskaita (IBAN)" error={error} hint="pvz. LT12 1000 0111 0100 1000">
              {(id) => (
                <Input
                  id={id}
                  value={iban}
                  onChange={(e) => setIban(e.target.value)}
                  autoComplete="off"
                  inputMode="text"
                  className="font-mono uppercase"
                  required
                />
              )}
            </Field>
            <Button type="submit" size="lg" loading={loading}>
              Išsaugoti
            </Button>
            <p className="flex gap-2 text-[13px] text-muted">
              <Lock className="size-4 shrink-0" aria-hidden />
              Prašome tik IBAN – niekada kortelės numerio ar PIN kodų.
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
