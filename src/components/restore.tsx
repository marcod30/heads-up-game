import { useState } from 'react';
import { BackupError, type RestorePlan } from '../lib/backup';
import { plural } from './CategoryForm';

export type Notice = { kind: 'ok' | 'warn'; text: string } | null;

export const categoriesCount = (n: number) => plural(n, 'categoría', 'categorías');

interface Options {
  /** Null: el archivo no traía categorías y ya se ha tratado de otra forma. */
  prepare: (file: File) => Promise<RestorePlan | null>;
  /** Principio del aviso final: «Copia restaurada». */
  done: string;
  failure: string;
}

/** Restaurar una copia o importar un archivo: solo pregunta si se va a sustituir alguna categoría. */
export function useRestore({ prepare, done, failure }: Options) {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [plan, setPlan] = useState<RestorePlan | null>(null);

  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    setNotice(null);
    setPlan(null);
    try {
      await task();
    } catch (err) {
      setNotice({ kind: 'warn', text: err instanceof BackupError ? err.message : failure });
    } finally {
      setBusy(false);
    }
  };

  const apply = async (p: RestorePlan) => {
    const problem = await p.apply();
    const parts = [
      p.added && `${categoriesCount(p.added)} ${p.added === 1 ? 'añadida' : 'añadidas'}`,
      p.replaced.length &&
        `${categoriesCount(p.replaced.length)} ${p.replaced.length === 1 ? 'sustituida' : 'sustituidas'}`,
      p.same && `${categoriesCount(p.same)} que ya tenías igual`,
      problem,
    ].filter(Boolean);
    setNotice({ kind: problem ? 'warn' : 'ok', text: `${done}: ${parts.join(' · ')}.` });
  };

  return {
    busy,
    notice,
    setNotice,
    plan,
    open: (file: File) =>
      void run(async () => {
        const p = await prepare(file);
        if (p?.replaced.length) setPlan(p);
        else if (p) await apply(p);
      }),
    confirm: () => plan && void run(() => apply(plan)),
    cancel: () => setPlan(null),
  };
}

/** La pregunta antes de sustituir y el aviso con el resultado. */
export function RestoreMessages({ restore }: { restore: ReturnType<typeof useRestore> }) {
  const { plan, notice, confirm, cancel } = restore;
  return (
    <>
      {plan && (
        <div className="notice notice--warn" role="alert">
          <p>
            {plan.replaced.length === 1
              ? `Ya tienes «${plan.replaced[0]}», pero distinta. Se sustituirá por la del archivo.`
              : `Ya tienes ${plan.replaced.length} categorías que son distintas en el archivo y se sustituirán: ${plan.replaced.map((n) => `«${n}»`).join(', ')}.`}
          </p>
          <div className="backup__actions">
            <button className="mini-btn mini-btn--danger" onClick={confirm}>
              Sustituir
            </button>
            <button className="mini-btn" onClick={cancel}>
              Cancelar
            </button>
          </div>
        </div>
      )}
      {notice && (
        <p className={`notice notice--${notice.kind}`} role="status">
          {notice.text}
        </p>
      )}
    </>
  );
}
