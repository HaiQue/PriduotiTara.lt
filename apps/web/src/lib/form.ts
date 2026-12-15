import { useState, type FormEvent } from 'react';
import { ApiError } from './api';

/** Paprasta formos būsena: laukai, klaidos pagal lauką ir siuntimo būsena. */
export function useApiForm<T extends Record<string, string | boolean>>(initial: T) {
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const set = (k: keyof T) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const toggle = (k: keyof T) => (e: { target: { checked: boolean } }) => setForm((f) => ({ ...f, [k]: e.target.checked }));

  const submit = (send: (form: T) => Promise<unknown>) => async (e: FormEvent) => {
    e.preventDefault();
    setState('sending');
    setErrors({});
    try {
      await send(form);
      setState('sent');
    } catch (err) {
      setState('error');
      if (err instanceof ApiError && err.issues) setErrors(Object.fromEntries(err.issues.map((i) => [i.path, i.message])));
      setMessage(err instanceof Error ? err.message : 'Klaida');
    }
  };

  /** Bendra klaida rodoma tik tada, kai ji nepriskirta konkrečiam laukui. */
  const formError = state === 'error' && !Object.keys(errors).length ? message : '';

  return { form, set, toggle, errors, state, submit, formError };
}
