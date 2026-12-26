import { useRef, useState, type CSSProperties, type FormEvent } from 'react';
import type { Category } from '../types';
import { CategoryFields, CategoryPreview, plural } from '../components/CategoryForm';
import { MyCategories } from '../components/MyCategories';
import { randomColor } from '../lib/categoryColors';
import {
  buildAdivinaShare,
  EMOJI_CHOICES,
  MAX_WORD_LENGTH,
  MAX_WORDS,
  mergeWords,
  newCategoryId,
  prepareAdivinaImport,
  readWordFiles,
} from '../lib/customCategories';

interface Props {
  customCategories: Category[];
  onSave: (category: Category) => boolean;
  onDelete: (id: string) => void;
  /** Guarda la lista completa (al importar). Devuelve false si no se puede. */
  onImport: (list: Category[]) => boolean;
}

interface Draft {
  id: string | null; // null = categoría nueva
  name: string;
  emoji: string;
  color: string | null; // null = al azar
  words: string[];
}

type Notice = { kind: 'ok' | 'warn'; text: string } | null;

export function CreateScreen({ customCategories, onSave, onDelete, onImport }: Props) {
  const empty = (): Draft => ({ id: null, name: '', emoji: EMOJI_CHOICES[0], color: null, words: [] });
  const [draft, setDraft] = useState<Draft>(empty);
  const [wordInput, setWordInput] = useState('');
  const [formKey, setFormKey] = useState(0); // al cambiar, el formulario empieza limpio
  const [notice, setNotice] = useState<Notice>(null);
  const [triedSave, setTriedSave] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const topRef = useRef<HTMLHeadingElement>(null);

  const update = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));

  const addWords = (incoming: string[], source: 'manual' | 'file') => {
    const r = mergeWords(draft.words, incoming);
    update({ words: r.words });
    const parts = [`${plural(r.added, 'palabra añadida', 'palabras añadidas')}`];
    if (r.duplicates) parts.push(plural(r.duplicates, 'repetida ignorada', 'repetidas ignoradas'));
    if (r.overLimit) parts.push(`${r.overLimit} fuera del límite de ${MAX_WORDS}`);
    if (source === 'manual' && r.duplicates) {
      setNotice({ kind: 'warn', text: 'Esa palabra ya está en la lista.' });
    } else if (source === 'manual' && r.overLimit) {
      setNotice({ kind: 'warn', text: `Has llegado al máximo de ${MAX_WORDS} palabras.` });
    } else if (source === 'file' || r.duplicates || r.overLimit) {
      setNotice({ kind: r.added ? 'ok' : 'warn', text: parts.join(' · ') });
    } else {
      setNotice(null);
    }
  };

  const submitWord = (e: FormEvent) => {
    e.preventDefault();
    if (!wordInput.trim()) return;
    addWords([wordInput], 'manual');
    setWordInput('');
  };

  const onFiles = async (files: FileList | File[] | null) => {
    if (!files?.length) return;
    const { words, rejected, shared } = await readWordFiles(files);
    if (fileRef.current) fileRef.current.value = '';
    if (shared.length) {
      setNotice({ kind: 'warn', text: `«${shared[0]}» trae categorías completas: ábrelo con Importar, en «Tus categorías».` });
      return;
    }
    if (rejected.length && !words.length) {
      setNotice({ kind: 'warn', text: `No se ha podido leer: ${rejected.join(', ')}. Usa archivos .csv o .txt.` });
      return;
    }
    addWords(words, 'file');
    if (rejected.length) {
      setNotice((n) => ({ kind: 'warn', text: `${n?.text ?? ''} · Ignorados: ${rejected.join(', ')}` }));
    }
  };

  const edit = (c: Category) => {
    setDraft({ id: c.id, name: c.name, emoji: c.emoji, color: c.color, words: [...c.words] });
    setNotice(null);
    setTriedSave(false);
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const reset = () => {
    setDraft(empty());
    setWordInput('');
    setFormKey((k) => k + 1);
    setTriedSave(false);
  };

  const name = draft.name.trim();
  const canSave = name.length > 0 && draft.words.length > 0;

  const save = () => {
    setTriedSave(true);
    if (!canSave) return;
    const saved = onSave({
      id: draft.id ?? newCategoryId(),
      name,
      emoji: draft.emoji,
      color: draft.color ?? randomColor(),
      words: draft.words,
      custom: true,
    });
    if (!saved) {
      setNotice({ kind: 'warn', text: 'No se ha podido guardar en este dispositivo (¿navegación privada?).' });
      return;
    }
    setNotice({ kind: 'ok', text: `«${name}» guardada. Ya puedes elegirla en Jugar.` });
    reset();
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <main className="screen create-screen with-nav" style={{ '--accent': draft.color ?? undefined } as CSSProperties}>
      <h1 className="page-title">Categorías</h1>

      <MyCategories
        items={customCategories.map((c) => ({ ...c, count: plural(c.words.length, 'palabra', 'palabras') }))}
        onEdit={(id) => edit(customCategories.find((c) => c.id === id)!)}
        onDelete={(id) => {
          onDelete(id);
          if (draft.id === id) reset();
        }}
        buildShare={(ids) => buildAdivinaShare(customCategories.filter((c) => ids.includes(c.id)))}
        prepareImport={async (file) => {
          const plan = await prepareAdivinaImport(file, customCategories, onImport);
          if (!plan) {
            // Es una lista de palabras corriente: va a la categoría que se está creando.
            await onFiles([file]);
            topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
          return plan;
        }}
      />

      <h2 ref={topRef} className="page-title create-title">
        {draft.id ? 'Editar categoría' : 'Nueva categoría'}
      </h2>

      {notice && (
        <p className={`notice notice--${notice.kind}`} role="status">
          {notice.text}
        </p>
      )}

      <CategoryPreview value={draft} count={plural(draft.words.length, 'palabra', 'palabras')} />
      <CategoryFields
        key={formKey}
        value={draft}
        onChange={update}
        placeholder="Ej.: Series de los 90"
        showErrors={triedSave}
      />

      <section className="settings-group" aria-labelledby="words-title">
        <h2 id="words-title" className="settings-group__title">
          Palabras · {draft.words.length}
        </h2>
        <form className="word-form" onSubmit={submitWord}>
          <input
            className="text-input"
            value={wordInput}
            maxLength={MAX_WORD_LENGTH}
            placeholder="Escribe una palabra o expresión"
            aria-label="Nueva palabra"
            autoComplete="off"
            enterKeyHint="done"
            onChange={(e) => setWordInput(e.target.value)}
          />
          <button type="submit" className="btn-add" disabled={!wordInput.trim()}>
            Añadir
          </button>
        </form>

        <input
          ref={fileRef}
          type="file"
          accept=".csv,.txt,text/csv,text/plain"
          multiple
          hidden
          onChange={(e) => void onFiles(e.target.files)}
        />
        <button type="button" className="btn-upload" onClick={() => fileRef.current?.click()}>
          <span aria-hidden>📄</span> Subir archivo .csv o .txt
        </button>
        <p className="hint">En .txt, una palabra por línea. En .csv, cada celda cuenta como una palabra.</p>

        {draft.words.length > 0 ? (
          <>
            <ul className="word-list" aria-label="Palabras de la categoría">
              {draft.words.map((w) => (
                <li key={w} className="word-chip">
                  <span>{w}</span>
                  <button
                    type="button"
                    aria-label={`Quitar ${w}`}
                    onClick={() => update({ words: draft.words.filter((x) => x !== w) })}
                  >
                    ✕
                  </button>
                </li>
              ))}
            </ul>
            <button type="button" className="link-btn" onClick={() => update({ words: [] })}>
              Vaciar lista
            </button>
          </>
        ) : (
          <p className={`empty-words ${triedSave ? 'field-error' : ''}`}>Añade al menos una palabra.</p>
        )}
      </section>

      <div className="create-actions">
        <button className="btn-start" onClick={save} aria-disabled={!canSave}>
          {draft.id ? 'Guardar cambios' : 'Guardar categoría'}
        </button>
        {draft.id && (
          <button className="btn-ghost" onClick={reset}>
            Cancelar edición
          </button>
        )}
      </div>
    </main>
  );
}
