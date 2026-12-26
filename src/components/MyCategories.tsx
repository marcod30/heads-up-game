import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { RestorePlan } from '../lib/backup';
import { shareFile } from '../lib/share';
import type { CategoryIdentity } from './CategoryForm';
import { EditIcon, ImportIcon, ShareIcon, TrashIcon } from './icons';
import { RestoreMessages, useRestore } from './restore';

interface Props {
  items: (CategoryIdentity & { id: string; count: string })[];
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
  /** Editar otra haría perder lo que se está creando: se pide confirmación. */
  confirmEdit?: boolean;
  /** Mientras se añaden fotos no se puede tocar la lista. */
  disabled?: boolean;
  /** Archivo con estas categorías, para enviarlo. */
  buildShare: (ids: string[]) => Promise<File>;
  prepareImport: (file: File) => Promise<RestorePlan | null>;
}

/** Con más, la lista empieza recogida para no alejar el formulario. */
const COLLAPSED = 3;

// Android oculta en el selector los archivos cuyo tipo no esté en la lista, y cada app guarda los .csv con uno.
const IMPORT_TYPES =
  '.csv,.txt,.zip,text/csv,text/plain,text/comma-separated-values,application/csv,application/vnd.ms-excel,application/zip,application/x-zip-compressed';

/** «Tus categorías»: editar, borrar, compartir e importar las que envíen otros. */
export function MyCategories(props: Props) {
  const { items, onEdit, onDelete, confirmEdit = false, disabled = false, buildShare, prepareImport } = props;
  const [confirm, setConfirm] = useState<{ id: string; action: 'edit' | 'delete' } | null>(null);
  const [expanded, setExpanded] = useState(false);
  /** Categorías marcadas para compartir; null si no se está compartiendo. */
  const [picked, setPicked] = useState<string[] | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const restore = useRestore({
    prepare: prepareImport,
    done: 'Importado',
    failure: 'No se ha podido importar (¿falta espacio o es navegación privada?).',
  });
  const { setNotice } = restore;

  // El archivo se prepara al marcar: el menú de compartir solo se abre si se pide en el mismo toque.
  const key = picked?.join() ?? '';
  useEffect(() => {
    setFile(null);
    if (!key) return;
    let current = true;
    buildShare(key.split(',')).then(
      (f) => current && setFile(f),
      () => current && setNotice({ kind: 'warn', text: 'No se ha podido preparar el archivo para compartir.' }),
    );
    return () => {
      current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const share = async (f: File) => {
    const result = await shareFile(f);
    if (result === 'cancelled') return;
    setPicked(null);
    setNotice({
      kind: 'ok',
      text: `${result === 'downloaded' ? `Se ha descargado «${f.name}» para que lo envíes. ` : ''}Quien lo reciba tiene que guardarlo y abrirlo en este juego con Crear → Importar.`,
    });
  };

  const collapsed = !expanded && !picked && items.length > COLLAPSED + 1;
  const visible = collapsed ? items.slice(0, COLLAPSED) : items;

  return (
    <section className="settings-group" aria-labelledby="mine-title">
      <h2 id="mine-title" className="settings-group__title">
        Tus categorías{items.length > 0 && ` · ${items.length}`}
      </h2>

      {picked ? (
        <p className="hint">Marca las que quieras compartir.</p>
      ) : (
        <>
          {!items.length && <p className="hint">Aún no tienes ninguna. Crea la primera aquí abajo o importa las que te envíen.</p>}
          <div className="backup__actions">
            {items.length > 0 && (
              <button
                className="mini-btn"
                disabled={disabled || restore.busy}
                onClick={() => {
                  setConfirm(null);
                  setNotice(null);
                  setPicked(items.length === 1 ? [items[0].id] : []);
                }}
              >
                <ShareIcon />
                Compartir
              </button>
            )}
            <button className="mini-btn" disabled={disabled || restore.busy} onClick={() => importRef.current?.click()}>
              <ImportIcon />
              {restore.busy ? 'Importando…' : 'Importar'}
            </button>
          </div>
        </>
      )}
      <input
        ref={importRef}
        type="file"
        accept={IMPORT_TYPES}
        hidden
        aria-label="Importar categorías"
        onChange={(e) => {
          const chosen = e.target.files?.[0];
          e.target.value = '';
          if (chosen) restore.open(chosen);
        }}
      />
      <RestoreMessages restore={restore} />

      {items.length > 0 && (
        <ul className="mine-list">
          {visible.map((c) => {
            const on = picked?.includes(c.id);
            const text = (
              <>
                <span className="mine-item__emoji" aria-hidden>
                  {c.emoji}
                </span>
                <span className="mine-item__text">
                  <span className="mine-item__name">{c.name}</span>
                  <span className="mine-item__count">
                    {confirm?.id === c.id && confirm.action === 'edit' ? 'Perderás lo que estás creando' : c.count}
                  </span>
                </span>
              </>
            );
            const style = { '--accent': c.color } as CSSProperties;
            if (picked) {
              return (
                <li key={c.id}>
                  <button
                    className={`mine-item mine-item--pick ${on ? 'mine-item--on' : ''}`}
                    style={style}
                    role="checkbox"
                    aria-checked={on}
                    onClick={() => setPicked(on ? picked.filter((id) => id !== c.id) : [...picked, c.id])}
                  >
                    {text}
                    <span className="mine-item__check" aria-hidden>
                      ✓
                    </span>
                  </button>
                </li>
              );
            }
            return (
              <li key={c.id} className="mine-item" style={style}>
                {text}
                {confirm?.id === c.id ? (
                  <span className="mine-item__actions">
                    <button
                      className="mini-btn mini-btn--danger"
                      onClick={() => {
                        setConfirm(null);
                        if (confirm.action === 'edit') onEdit(c.id);
                        else onDelete(c.id);
                      }}
                    >
                      {confirm.action === 'edit' ? 'Descartar' : 'Borrar'}
                    </button>
                    <button className="mini-btn" onClick={() => setConfirm(null)}>
                      No
                    </button>
                  </span>
                ) : (
                  <span className="mine-item__actions">
                    <button
                      className="icon-btn"
                      disabled={disabled}
                      onClick={() => (confirmEdit ? setConfirm({ id: c.id, action: 'edit' }) : onEdit(c.id))}
                      aria-label={`Editar ${c.name}`}
                    >
                      <EditIcon />
                    </button>
                    <button
                      className="icon-btn"
                      disabled={disabled}
                      onClick={() => setConfirm({ id: c.id, action: 'delete' })}
                      aria-label={`Borrar ${c.name}`}
                    >
                      <TrashIcon />
                    </button>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {!picked && items.length > COLLAPSED + 1 && (
        <button className="link-btn" onClick={() => setExpanded(!expanded)}>
          {expanded ? 'Ver menos' : `Ver las ${items.length}`}
        </button>
      )}

      {picked && (
        <div className="share-bar">
          <button className="btn-add" disabled={!file} onClick={() => file && void share(file)}>
            {picked.length && !file ? 'Preparando…' : `Compartir${picked.length > 1 ? ` ${picked.length}` : ''}`}
          </button>
          {items.length > 1 && (
            <button
              className="mini-btn"
              onClick={() => setPicked(picked.length === items.length ? [] : items.map((c) => c.id))}
            >
              {picked.length === items.length ? 'Ninguna' : 'Todas'}
            </button>
          )}
          <button className="mini-btn" onClick={() => setPicked(null)}>
            Cancelar
          </button>
        </div>
      )}
    </section>
  );
}
