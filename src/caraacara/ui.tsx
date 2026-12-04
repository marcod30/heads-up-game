import type { CSSProperties, ReactNode } from 'react';
import { IMAGE_CATEGORIES } from './data';
import { CLOCK_OPTIONS } from './net/protocol';

/** 38.4 (siempre con una décima, redondeando hacia abajo). */
export function fmtClock(ms: number): string {
  return (Math.floor(Math.max(0, ms) / 100) / 10).toFixed(1);
}

export function ClockChips({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="chips" role="radiogroup" aria-label="Tiempo por jugador">
      {CLOCK_OPTIONS.map((s) => (
        <button
          key={s}
          role="radio"
          aria-checked={s === value}
          className={`chip ${s === value ? 'chip--on' : ''}`}
          onClick={() => onChange(s)}
        >
          {s} s
        </button>
      ))}
    </div>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string; desc?: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={o.value === value}
          className={`segmented__item ${o.value === value ? 'segmented__item--on' : ''}`}
          onClick={() => onChange(o.value)}
        >
          <span className="segmented__label">{o.label}</span>
          {o.desc && <span className="segmented__desc">{o.desc}</span>}
        </button>
      ))}
    </div>
  );
}

interface PickerProps {
  selected: string[];
  onChange: (ids: string[]) => void;
}

/** Rejilla de categorías (varias a la vez) con botón de categoría aleatoria. */
export function CategoryPicker({ selected, onChange }: PickerProps) {
  const toggle = (id: string) => onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  const random = () => {
    const others = IMAGE_CATEGORIES.filter((c) => !(selected.length === 1 && selected[0] === c.id));
    onChange([others[Math.floor(Math.random() * others.length)].id]);
  };
  const notes = IMAGE_CATEGORIES.filter((c) => c.note && selected.includes(c.id));
  return (
    <div className="picker">
      <div className="picker__actions">
        <button className="mini-btn" onClick={random}>
          🎲 Aleatoria
        </button>
        {selected.length > 0 && (
          <button className="mini-btn" onClick={() => onChange([])}>
            Quitar selección
          </button>
        )}
      </div>
      <div className="grid">
        {IMAGE_CATEGORIES.map((c) => {
          const on = selected.includes(c.id);
          return (
            <button
              key={c.id}
              className={`card ${on ? 'card--selected' : ''}`}
              style={{ '--accent': c.color } as CSSProperties}
              aria-pressed={on}
              onClick={() => toggle(c.id)}
            >
              <span className="card__check" aria-hidden>
                ✓
              </span>
              <span className="card__emoji" aria-hidden>
                {c.emoji}
              </span>
              <span className="card__name">{c.name}</span>
              <span className="card__count">{c.cards.length} imágenes</span>
            </button>
          );
        })}
      </div>
      {notes.map((c) => (
        <p key={c.id} className="hint">
          {c.emoji} {c.note}
        </p>
      ))}
    </div>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="settings-group">
      <h2 className="settings-group__title">{title}</h2>
      {children}
    </section>
  );
}
