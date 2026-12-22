import { useEffect, useRef, useState } from 'react';
import { BackupError, deliverBackup, type RestorePlan } from '../lib/backup';
import { plural } from './CategoryForm';
import type { GameId } from './GameMenu';

interface Props {
  game: GameId;
  /** Categorías propias que hay ahora mismo. */
  count: number;
  /** Qué contiene la copia, para la descripción. */
  contents: string;
  build: () => Promise<Blob>;
  prepare: (file: File) => Promise<RestorePlan>;
}

type Notice = { kind: 'ok' | 'warn'; text: string } | null;

const categories = (n: number) => plural(n, 'categoría', 'categorías');

/** Sección de Ajustes para guardar en un .zip las categorías propias de un juego y recuperarlas. */
export function BackupSettings({ game, count, contents, build, prepare }: Props) {
  const [busy, setBusy] = useState<'create' | 'restore' | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [plan, setPlan] = useState<RestorePlan | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  // La sección está al final: sin esto, la pregunta o el aviso quedarían tapados por la barra de navegación.
  useEffect(() => {
    if (plan || notice) boxRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [plan, notice]);

  const run = async (kind: 'create' | 'restore', task: () => Promise<void>, failure: string) => {
    setBusy(kind);
    setNotice(null);
    try {
      await task();
    } catch (err) {
      setNotice({ kind: 'warn', text: err instanceof BackupError ? err.message : failure });
    } finally {
      setBusy(null);
    }
  };

  const create = () =>
    run(
      'create',
      async () => {
        if (await deliverBackup(game, await build())) {
          setNotice({ kind: 'ok', text: `Copia creada con ${categories(count)}. Guarda el .zip en un lugar seguro.` });
        }
      },
      'No se ha podido crear la copia.',
    );

  const apply = async (p: RestorePlan) => {
    setPlan(null);
    const problem = await p.apply();
    const parts = [
      p.added && `${categories(p.added)} ${p.added === 1 ? 'añadida' : 'añadidas'}`,
      p.replaced.length && `${categories(p.replaced.length)} ${p.replaced.length === 1 ? 'sustituida' : 'sustituidas'}`,
      p.same && `${categories(p.same)} que ya tenías igual`,
      problem,
    ].filter(Boolean);
    setNotice({ kind: problem ? 'warn' : 'ok', text: `Copia restaurada: ${parts.join(' · ')}.` });
  };

  const restoreFailure = 'No se ha podido restaurar la copia (¿falta espacio o es navegación privada?).';

  const onFile = (file: File | undefined) => {
    if (fileRef.current) fileRef.current.value = '';
    if (!file) return;
    setPlan(null);
    void run(
      'restore',
      async () => {
        const p = await prepare(file);
        // Solo se pregunta si se va a perder algo.
        if (p.replaced.length) setPlan(p);
        else await apply(p);
      },
      restoreFailure,
    );
  };

  return (
    <section className="settings-group" aria-labelledby="g-copia">
      <h2 id="g-copia" className="settings-group__title">
        Copia de seguridad
      </h2>
      <div ref={boxRef} className="backup">
        <p className="setting-row__desc">
          Tus categorías solo están en este móvil. Guárdalas en un .zip ({contents}) para recuperarlas o pasarlas a otro.
        </p>
        <div className="backup__actions">
          <button className="mini-btn" disabled={!!busy || count === 0} onClick={() => void create()}>
            {busy === 'create' ? 'Creando…' : '⬇️ Crear copia'}
          </button>
          <button className="mini-btn" disabled={!!busy} onClick={() => fileRef.current?.click()}>
            {busy === 'restore' ? 'Restaurando…' : '⬆️ Restaurar copia'}
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept=".zip,application/zip,application/x-zip-compressed"
          hidden
          onChange={(e) => onFile(e.target.files?.[0])}
        />
        {count === 0 && !notice && <p className="setting-row__desc">Aún no tienes categorías propias que guardar.</p>}
        {plan && (
          <div className="notice notice--warn" role="alert">
            <p>
              {plan.replaced.length === 1
                ? `Ya tienes «${plan.replaced[0]}», pero distinta. Se sustituirá por la de la copia.`
                : `Ya tienes ${plan.replaced.length} categorías que son distintas en la copia y se sustituirán: ${plan.replaced.map((n) => `«${n}»`).join(', ')}.`}
            </p>
            <div className="backup__actions">
              <button
                className="mini-btn mini-btn--danger"
                onClick={() => void run('restore', () => apply(plan), restoreFailure)}
              >
                Sustituir y restaurar
              </button>
              <button className="mini-btn" onClick={() => setPlan(null)}>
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
      </div>
    </section>
  );
}
