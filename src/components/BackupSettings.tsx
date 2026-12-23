import { useEffect, useRef, useState } from 'react';
import { deliverBackup, type RestorePlan } from '../lib/backup';
import type { GameId } from './GameMenu';
import { categoriesCount, RestoreMessages, useRestore } from './restore';

interface Props {
  game: GameId;
  /** Categorías propias que hay ahora mismo. */
  count: number;
  /** Qué contiene la copia, para la descripción. */
  contents: string;
  build: () => Promise<Blob>;
  prepare: (file: File) => Promise<RestorePlan>;
}

/** Sección de Ajustes para guardar en un .zip las categorías propias de un juego y recuperarlas. */
export function BackupSettings({ game, count, contents, build, prepare }: Props) {
  const [creating, setCreating] = useState(false);
  const restore = useRestore({
    prepare,
    done: 'Copia restaurada',
    failure: 'No se ha podido restaurar la copia (¿falta espacio o es navegación privada?).',
  });
  const { notice, plan, setNotice } = restore;
  const busy = creating || restore.busy;
  const fileRef = useRef<HTMLInputElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  // La sección está al final: sin esto, la pregunta o el aviso quedarían tapados por la barra de navegación.
  useEffect(() => {
    if (plan || notice) boxRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [plan, notice]);

  const create = async () => {
    setCreating(true);
    setNotice(null);
    try {
      if (await deliverBackup(game, await build())) {
        setNotice({
          kind: 'ok',
          text: `Copia creada con ${categoriesCount(count)}. Guarda el .zip en un lugar seguro.`,
        });
      }
    } catch {
      setNotice({ kind: 'warn', text: 'No se ha podido crear la copia.' });
    } finally {
      setCreating(false);
    }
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
          <button className="mini-btn" disabled={busy || count === 0} onClick={() => void create()}>
            {creating ? 'Creando…' : '⬇️ Crear copia'}
          </button>
          <button className="mini-btn" disabled={busy} onClick={() => fileRef.current?.click()}>
            {restore.busy ? 'Restaurando…' : '⬆️ Restaurar copia'}
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept=".zip,application/zip,application/x-zip-compressed"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) restore.open(file);
          }}
        />
        {count === 0 && !notice && <p className="setting-row__desc">Aún no tienes categorías propias que guardar.</p>}
        <RestoreMessages restore={restore} />
      </div>
    </section>
  );
}
