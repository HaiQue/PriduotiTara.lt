import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from './ui';

interface ConfirmOptions {
  title: string;
  body?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'primary' | 'danger';
}

type ConfirmFn = (opts: ConfirmOptions) => Promise<boolean>;
const Ctx = createContext<ConfirmFn | null>(null);

/** Stilizuotas patvirtinimo langas vietoj naršyklės confirm(). Naudoja <dialog> – fokusas ir Esc veikia savaime. */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [state, setState] = useState<(ConfirmOptions & { resolve: (v: boolean) => void }) | null>(null);

  const confirm = useCallback<ConfirmFn>((opts) => new Promise((resolve) => setState({ ...opts, resolve })), []);

  useEffect(() => {
    if (state && !ref.current?.open) ref.current?.showModal();
  }, [state]);

  const close = (value: boolean) => {
    state?.resolve(value);
    ref.current?.close();
    setState(null);
  };

  return (
    <Ctx.Provider value={confirm}>
      {children}
      <dialog
        ref={ref}
        aria-labelledby="confirm-title"
        onCancel={(e) => {
          e.preventDefault();
          close(false);
        }}
        className="m-auto w-[min(440px,calc(100vw-32px))] rounded-[18px] border border-line bg-white p-0 text-ink shadow-2xl backdrop:bg-forest/50"
      >
        {state && (
          <div className="flex flex-col gap-4 p-6">
            <h2 id="confirm-title" className="text-xl font-bold">
              {state.title}
            </h2>
            {state.body && <div className="text-[15px] leading-relaxed text-body">{state.body}</div>}
            <div className="mt-2 flex flex-wrap justify-end gap-2">
              <Button variant="outline" onClick={() => close(false)} autoFocus>
                {state.cancelLabel ?? 'Atšaukti'}
              </Button>
              <Button variant={state.tone === 'danger' ? 'danger' : 'primary'} onClick={() => close(true)}>
                {state.confirmLabel ?? 'Patvirtinti'}
              </Button>
            </div>
          </div>
        )}
      </dialog>
    </Ctx.Provider>
  );
}

export function useConfirm(): ConfirmFn {
  const v = useContext(Ctx);
  if (!v) throw new Error('useConfirm be ConfirmProvider');
  return v;
}
