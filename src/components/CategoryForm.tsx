import { useState, type CSSProperties } from 'react';
import { EMOJI_CHOICES, MAX_NAME_LENGTH } from '../lib/customCategories';

// Piezas comunes a las pantallas de crear categorías de los dos juegos.

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export interface CategoryIdentity {
  name: string;
  emoji: string;
  color: string;
}

/** Primer carácter visible (un emoji compuesto cuenta como uno). */
function firstGrapheme(text: string): string {
  const t = text.trim();
  if (!t) return '';
  if ('Segmenter' in Intl) {
    const seg = new Intl.Segmenter('es', { granularity: 'grapheme' });
    for (const { segment } of seg.segment(t)) return segment;
  }
  return Array.from(t)[0];
}

/** Vista previa con el mismo aspecto que en la portada. */
export function CategoryPreview({ value, count }: { value: CategoryIdentity; count: string }) {
  return (
    <div className="create-preview">
      <div className="card card--preview" aria-hidden>
        <span className="card__emoji">{value.emoji}</span>
        <span className="card__name">{value.name.trim() || 'Tu categoría'}</span>
        <span className="card__count">{count}</span>
      </div>
    </div>
  );
}

interface FieldsProps {
  value: CategoryIdentity;
  onChange: (patch: Partial<CategoryIdentity>) => void;
  colors: string[];
  placeholder: string;
  showErrors: boolean;
}

/** Nombre, emoji y color. */
export function CategoryFields({ value, onChange, colors, placeholder, showErrors }: FieldsProps) {
  const [customEmoji, setCustomEmoji] = useState('');
  const nameMissing = showErrors && !value.name.trim();
  return (
    <>
      <section className="settings-group">
        <label htmlFor="cat-name" className="settings-group__title">
          Nombre
        </label>
        <input
          id="cat-name"
          className={`text-input ${nameMissing ? 'text-input--error' : ''}`}
          value={value.name}
          maxLength={MAX_NAME_LENGTH}
          placeholder={placeholder}
          autoComplete="off"
          onChange={(e) => onChange({ name: e.target.value })}
        />
        {nameMissing && <span className="field-error">Ponle un nombre a la categoría.</span>}
      </section>

      <section className="settings-group" aria-labelledby="emoji-title">
        <h2 id="emoji-title" className="settings-group__title">
          Emoji
        </h2>
        <div className="emoji-grid" role="radiogroup" aria-labelledby="emoji-title">
          {EMOJI_CHOICES.map((e) => (
            <button
              key={e}
              role="radio"
              aria-checked={value.emoji === e}
              aria-label={e}
              className={`emoji-option ${value.emoji === e ? 'emoji-option--on' : ''}`}
              onClick={() => onChange({ emoji: e })}
            >
              {e}
            </button>
          ))}
        </div>
        <label className="emoji-custom">
          <span>¿Otro? Escríbelo aquí</span>
          <input
            className="text-input text-input--emoji"
            value={customEmoji}
            placeholder="😎"
            aria-label="Escribe cualquier emoji"
            onChange={(e) => {
              const g = firstGrapheme(e.target.value);
              setCustomEmoji(g);
              if (g) onChange({ emoji: g });
            }}
          />
        </label>
      </section>

      <section className="settings-group" aria-labelledby="color-title">
        <h2 id="color-title" className="settings-group__title">
          Color
        </h2>
        <div className="color-row" role="radiogroup" aria-labelledby="color-title">
          {colors.map((c) => (
            <button
              key={c}
              role="radio"
              aria-checked={value.color === c}
              aria-label={`Color ${c}`}
              className={`color-swatch ${value.color === c ? 'color-swatch--on' : ''}`}
              style={{ '--swatch': c } as CSSProperties}
              onClick={() => onChange({ color: c })}
            />
          ))}
        </div>
      </section>
    </>
  );
}

interface MineProps {
  items: (CategoryIdentity & { id: string; count: string })[];
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
  /** Editar otra haría perder lo que se está creando: se pide confirmación. */
  confirmEdit?: boolean;
}

/** «Tus categorías»: editar y borrar. */
export function MyCategories({ items, onEdit, onDelete, confirmEdit = false }: MineProps) {
  const [confirm, setConfirm] = useState<{ id: string; action: 'edit' | 'delete' } | null>(null);
  if (!items.length) return null;
  return (
    <section className="settings-group" aria-labelledby="mine-title">
      <h2 id="mine-title" className="settings-group__title">
        Tus categorías
      </h2>
      <ul className="mine-list">
        {items.map((c) => (
          <li key={c.id} className="mine-item" style={{ '--accent': c.color } as CSSProperties}>
            <span className="mine-item__emoji" aria-hidden>
              {c.emoji}
            </span>
            <span className="mine-item__text">
              <span className="mine-item__name">{c.name}</span>
              <span className="mine-item__count">
                {confirm?.id === c.id && confirm.action === 'edit' ? 'Perderás lo que estás creando' : c.count}
              </span>
            </span>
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
                  className="mini-btn"
                  onClick={() => (confirmEdit ? setConfirm({ id: c.id, action: 'edit' }) : onEdit(c.id))}
                  aria-label={`Editar ${c.name}`}
                >
                  Editar
                </button>
                <button
                  className="mini-btn"
                  onClick={() => setConfirm({ id: c.id, action: 'delete' })}
                  aria-label={`Borrar ${c.name}`}
                >
                  Borrar
                </button>
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
