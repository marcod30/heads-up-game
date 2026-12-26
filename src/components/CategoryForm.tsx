import { useState, type CSSProperties } from 'react';
import { CATEGORY_COLORS } from '../lib/categoryColors';
import { EMOJI_CHOICES, MAX_NAME_LENGTH } from '../lib/customCategories';

// Piezas comunes a las pantallas de crear categorías de los dos juegos.

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export interface CategoryIdentity {
  name: string;
  emoji: string;
  /** Null: uno al azar, que se elige al guardar. */
  color: string | null;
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
    <div className="create-preview" style={value.color ? undefined : ({ '--accent': 'var(--ink)' } as CSSProperties)}>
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
  placeholder: string;
  showErrors: boolean;
}

/** Nombre, emoji y color. */
export function CategoryFields({ value, onChange, placeholder, showErrors }: FieldsProps) {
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
          <button
            role="radio"
            aria-checked={value.color === null}
            aria-label="Color al azar"
            className={`color-swatch color-swatch--random ${value.color === null ? 'color-swatch--on' : ''}`}
            onClick={() => onChange({ color: null })}
          >
            ?
          </button>
          {CATEGORY_COLORS.map((c) => (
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
