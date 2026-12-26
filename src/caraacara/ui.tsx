import { useMemo, type CSSProperties, type ReactNode } from 'react';
import { DurationSlider } from '../components/DurationSlider';
import { SortSelect } from '../components/SortSelect';
import { sortCategories, useCategorySort } from '../lib/categorySort';
import { useCategories } from './hooks';
import { OkIcon, PassIcon } from './icons';
import { CLOCK_OPTIONS } from './net/protocol';

/** 38.4 (siempre con una décima, redondeando hacia abajo). */
export function fmtClock(ms: number): string {
  return (Math.floor(Math.max(0, ms) / 100) / 10).toFixed(1);
}

/** Pasar y acierto, igual de anchos: los mismos en todos los duelos en voz alta. */
export function Acts({
  okLabel,
  disabled,
  onPass,
  onCorrect,
}: {
  okLabel: string;
  disabled: boolean;
  onPass: () => void;
  onCorrect: () => void;
}) {
  return (
    <div className="acts">
      <button className="act act--pass" disabled={disabled} onClick={onPass}>
        <PassIcon />
        Pasar
      </button>
      <button className="act act--ok" disabled={disabled} onClick={onCorrect}>
        <OkIcon />
        {okLabel}
      </button>
    </div>
  );
}

/** Tiempo de cada jugador: el mismo deslizador en Ajustes y en la sala. */
export function ClockSlider({ id, value, onChange }: { id: string; value: number; onChange: (v: number) => void }) {
  return (
    <DurationSlider
      id={id}
      label="Tiempo por jugador"
      value={value}
      min={CLOCK_OPTIONS[0]}
      max={CLOCK_OPTIONS[CLOCK_OPTIONS.length - 1]}
      step={CLOCK_OPTIONS[1] - CLOCK_OPTIONS[0]}
      onChange={onChange}
    />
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
  /** Varias categorías a la vez (una por duelo). Sin esto, elegir una categoría quita la anterior. */
  multiple?: boolean;
  /** Solo con multiple: «🎲 Cualquiera», una categoría al azar en cada duelo. */
  random?: boolean;
  onRandomChange?: (on: boolean) => void;
}

/**
 * Rejilla de categorías. Con una sola categoría, el dado elige una al azar; con varias (multiple),
 * activa el modo «cualquier categoría en cada duelo».
 */
export function CategoryPicker({ selected, onChange, multiple = false, random = false, onRandomChange }: PickerProps) {
  const [sort, setSort] = useCategorySort('cara');
  const all = useCategories();
  const categories = useMemo(() => sortCategories(all, sort, (c) => c.cards.length), [all, sort]);
  const toggle = (id: string) => {
    if (multiple) onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
    else onChange(selected[0] === id ? [] : [id]);
  };
  const pickRandom = () => {
    const others = categories.filter((c) => !(selected.length === 1 && selected[0] === c.id));
    onChange([others[Math.floor(Math.random() * others.length)].id]);
  };
  const notes = categories.filter((c) => c.note && (random || selected.includes(c.id)));
  return (
    <div className="picker">
      <div className="picker__actions">
        {multiple ? (
          <button
            className={`mini-btn ${random ? 'mini-btn--on' : ''}`}
            aria-pressed={random}
            onClick={() => onRandomChange?.(!random)}
          >
            🎲 Cualquiera
          </button>
        ) : (
          <button className="mini-btn" onClick={pickRandom}>
            🎲 Aleatoria
          </button>
        )}
        {(selected.length > 0 || random) && (
          <button
            className="mini-btn"
            onClick={() => {
              if (random) onRandomChange?.(false);
              onChange([]);
            }}
          >
            Quitar selección
          </button>
        )}
      </div>
      {multiple && (
        <p className="hint">
          {random
            ? '🎲 En cada duelo se juega una categoría al azar entre todas.'
            : 'Se juega una categoría por duelo, en orden aleatorio. Si hay más duelos que categorías, se repiten.'}
        </p>
      )}
      <SortSelect value={sort} onChange={setSort} unit="respuestas" />
      <div className="grid">
        {categories.map((c) => {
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
              <span className="card__count">
                {c.cards.length} imágenes
                {c.custom && <span className="card__tag">Tuya</span>}
              </span>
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
