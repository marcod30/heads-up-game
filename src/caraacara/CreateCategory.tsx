import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { CategoryFields, CategoryPreview, plural } from '../components/CategoryForm';
import { MyCategories } from '../components/MyCategories';
import { EMOJI_CHOICES } from '../lib/customCategories';
import { CardEditor, LEVELS } from './CardEditor';
import {
  deleteOwnCategory,
  draftFrom,
  forgetUnused,
  hasChanges,
  isComplete,
  loadDraft,
  MAX_CARDS,
  MIN_CARDS,
  newCard,
  saveDraft,
  saveOwnCategory,
  type CategoryDraft,
  type DraftCard,
} from './customCategories';
import { IMAGE_CATEGORIES } from './data';
import { useCategories } from './hooks';
import { addPhoto, CardImage, preparePhotos } from './media';
import { shrinkPhoto, suggestAnswer } from './photoImport';
import { buildCaraShare, prepareCaraImport } from './share';

const COLORS = [...new Set(IMAGE_CATEGORIES.map((c) => c.color))];
const EMPTY: CategoryDraft = { id: null, name: '', emoji: EMOJI_CHOICES[0], color: COLORS[0], cards: [] };

const images = (n: number) => plural(n, 'imagen', 'imágenes');

type Notice = { kind: 'ok' | 'warn'; text: string } | null;

/** Qué le falta a una carta, o su dificultad si está completa. */
function cardStatus(c: DraftCard): string {
  if (!c.answer.trim()) return c.level ? 'Falta la respuesta' : 'Sin rellenar';
  return LEVELS.find((l) => l.level === c.level)?.label ?? 'Falta la dificultad';
}

/** Crear y editar categorías con fotos. */
export function CreateCategory() {
  const [draft, setDraft] = useState<CategoryDraft | null>(null); // null: leyendo el borrador guardado
  const [queue, setQueue] = useState<string[] | null>(null);
  const [importing, setImporting] = useState<{ done: number; total: number } | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [triedSave, setTriedSave] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [formKey, setFormKey] = useState(0); // al cambiar, el formulario empieza limpio
  const mine = useCategories().filter((c) => c.custom);
  const fileRef = useRef<HTMLInputElement>(null);
  const topRef = useRef<HTMLHeadingElement>(null);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    void loadDraft().then(async (saved) => {
      if (saved) await preparePhotos(saved.cards.map((c) => c.photo));
      if (!alive.current) return;
      setDraft(saved ?? EMPTY);
      if (saved?.cards.length) setNotice({ kind: 'ok', text: 'Hemos recuperado la categoría que dejaste a medias.' });
    });
    return () => {
      alive.current = false;
    };
  }, []);

  // El borrador se guarda solo: si se cierra la app, se sigue por donde iba.
  useEffect(() => {
    if (draft) void saveDraft(hasChanges(draft) ? draft : null);
  }, [draft]);

  if (!draft) return <main className="screen loading-screen">Cargando…</main>;

  const update = (patch: Partial<CategoryDraft>) => setDraft((d) => d && { ...d, ...patch });
  const incomplete = draft.cards.filter((c) => !isComplete(c));
  const toTop = () => topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const open = (next: CategoryDraft) => {
    setDraft(next);
    setTriedSave(false);
    setConfirmDiscard(false);
    setFormKey((k) => k + 1);
    toTop();
  };

  /** Deja el borrador y borra las fotos que solo usaba él. */
  const discard = (next: CategoryDraft) => {
    const { cards } = draft;
    open(next);
    setNotice(null);
    void forgetUnused(cards, next.cards);
  };

  const edit = async (id: string) => {
    const c = mine.find((x) => x.id === id);
    if (!c) return;
    await preparePhotos(c.cards.map((k) => k.photo!));
    discard(draftFrom(c));
  };

  const onFiles = async (list: FileList | null) => {
    const files = Array.from(list ?? []);
    if (fileRef.current) fileRef.current.value = '';
    if (!files.length) return;
    setNotice(null);
    const photos = new Set(draft.cards.map((c) => c.photo));
    const added: string[] = [];
    const failed: string[] = [];
    let repeated = 0;
    let overLimit = 0;
    let full = false;
    for (const [i, file] of files.entries()) {
      if (!alive.current) return;
      setImporting({ done: i, total: files.length });
      if (photos.size >= MAX_CARDS) {
        overLimit = files.length - i;
        break;
      }
      let small: Blob;
      try {
        small = await shrinkPhoto(file);
      } catch {
        failed.push(file.name);
        continue;
      }
      try {
        const photo = await addPhoto(small);
        if (photos.has(photo)) {
          repeated++;
          continue;
        }
        photos.add(photo);
        const card = newCard(photo, suggestAnswer(file.name));
        added.push(card.id);
        setDraft((d) => d && { ...d, cards: [...d.cards, card] });
      } catch {
        full = true;
        break;
      }
    }
    if (!alive.current) return;
    setImporting(null);
    const problems = [
      full && 'No se han podido guardar todas las fotos en este móvil (¿falta espacio o es navegación privada?)',
      failed.length && `No se ha podido leer: ${failed.slice(0, 3).join(', ')}${failed.length > 3 ? ` y ${failed.length - 3} más` : ''}`,
      repeated && plural(repeated, 'imagen repetida ignorada', 'imágenes repetidas ignoradas'),
      overLimit && `${overLimit} fuera del límite de ${MAX_CARDS} imágenes`,
    ].filter(Boolean);
    if (problems.length) setNotice({ kind: 'warn', text: `${problems.join(' · ')}.` });
    if (added.length) setQueue(added);
  };

  const save = async () => {
    setTriedSave(true);
    if (!draft.name.trim() || draft.cards.length < MIN_CARDS || incomplete.length || saving) return;
    setSaving(true);
    try {
      await saveOwnCategory(draft);
      open(EMPTY);
      setNotice({ kind: 'ok', text: `«${draft.name.trim()}» guardada. Ya puedes elegirla en Jugar.` });
    } catch {
      setNotice({ kind: 'warn', text: 'No se ha podido guardar en este dispositivo (¿falta espacio o es navegación privada?).' });
      toTop();
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: string) => {
    try {
      await deleteOwnCategory(id, draft.id === id ? [] : draft.cards);
      if (draft.id === id) discard(EMPTY);
    } catch {
      setNotice({ kind: 'warn', text: 'No se ha podido borrar la categoría.' });
      toTop();
    }
  };

  const changed = hasChanges(draft);

  return (
    <main className="screen create-screen with-nav" style={{ '--accent': draft.color } as CSSProperties}>
      <h1 className="page-title">Categorías</h1>

      <MyCategories
        items={mine.map((c) => ({ ...c, count: images(c.cards.length) }))}
        onEdit={(id) => void edit(id)}
        onDelete={(id) => void remove(id)}
        confirmEdit={changed}
        disabled={!!importing}
        buildShare={buildCaraShare}
        prepareImport={prepareCaraImport}
      />

      <h2 ref={topRef} className="page-title create-title">
        {draft.id ? 'Editar categoría' : 'Nueva categoría'}
      </h2>

      {notice && (
        <p className={`notice notice--${notice.kind}`} role="status">
          {notice.text}
        </p>
      )}

      <CategoryPreview value={draft} count={images(draft.cards.length)} />
      <CategoryFields
        key={formKey}
        value={draft}
        onChange={update}
        colors={COLORS}
        placeholder="Ej.: Monumentos"
        showErrors={triedSave}
      />

      <section className="settings-group" aria-labelledby="photos-title">
        <h2 id="photos-title" className="settings-group__title">
          Imágenes · {draft.cards.length}
        </h2>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => void onFiles(e.target.files)}
        />
        <button type="button" className="btn-upload" disabled={!!importing} onClick={() => fileRef.current?.click()}>
          <span role="status">
            {importing ? `Preparando ${importing.done + 1} de ${importing.total}…` : '🖼️ Añadir fotos de la galería'}
          </span>
        </button>
        <p className="hint">
          Elige varias a la vez y después ponle a cada una su respuesta y su dificultad. Usa solo fotos tuyas o con
          licencia libre.
        </p>

        {incomplete.length > 0 && !importing && (
          <button type="button" className="btn-add photo-pending" onClick={() => setQueue(incomplete.map((c) => c.id))}>
            {incomplete.length === 1 ? 'Completar la que falta' : `Completar las ${incomplete.length} que faltan`}
          </button>
        )}

        {draft.cards.length > 0 && (
          <ul className="photo-grid" aria-label="Imágenes de la categoría">
            {draft.cards.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  className={`photo-tile ${isComplete(c) ? '' : 'photo-tile--incomplete'}`}
                  aria-label={`Editar ${c.answer || 'imagen sin respuesta'}: ${cardStatus(c)}`}
                  onClick={() => setQueue([c.id])}
                >
                  <CardImage card={c} className="photo-tile__img" />
                  <span className="photo-tile__answer">{c.answer || '—'}</span>
                  <span className={`photo-tile__level ${isComplete(c) ? `level--${c.level}` : ''}`}>{cardStatus(c)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {triedSave && draft.cards.length < MIN_CARDS && (
          <p className="empty-words field-error">Añade al menos {MIN_CARDS} imágenes.</p>
        )}
        {triedSave && incomplete.length > 0 && (
          <p className="empty-words field-error">Todas las imágenes necesitan respuesta y dificultad.</p>
        )}
      </section>

      <div className="create-actions">
        <button className="btn-start" onClick={() => void save()} disabled={!!importing || saving}>
          {draft.id ? 'Guardar cambios' : 'Guardar categoría'}
        </button>
        {(draft.id || changed) && !importing && (
          <button
            className={`btn-ghost ${confirmDiscard ? 'btn-ghost--danger' : ''}`}
            onBlur={() => setConfirmDiscard(false)}
            onClick={() => (changed && !confirmDiscard ? setConfirmDiscard(true) : discard(EMPTY))}
          >
            {confirmDiscard ? '¿Seguro? Toca otra vez' : draft.id ? 'Cancelar edición' : 'Descartar'}
          </button>
        )}
      </div>

      {queue && (
        <CardEditor
          queue={queue}
          cards={draft.cards}
          onChange={(id, patch) =>
            setDraft((d) => d && { ...d, cards: d.cards.map((c) => (c.id === id ? { ...c, ...patch } : c)) })
          }
          onRemove={(id) => {
            const rest = draft.cards.filter((c) => c.id !== id);
            update({ cards: rest });
            void forgetUnused(draft.cards.filter((c) => c.id === id), rest);
          }}
          onClose={() => setQueue(null)}
        />
      )}
    </main>
  );
}
