import type { CSSProperties } from 'react';

interface Props {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (seconds: number) => void;
}

/** Deslizador de segundos con marcas en cada valor posible. */
export function DurationSlider({ id, label, value, min, max, step, onChange }: Props) {
  const ticks = Array.from({ length: (max - min) / step + 1 }, (_, i) => min + i * step);
  const v = Math.min(max, Math.max(min, value));
  const pct = ((v - min) / (max - min)) * 100;
  return (
    <div className="setting-row setting-row--slider">
      <div className="slider-head">
        <label htmlFor={id} className="setting-row__label">
          {label}
        </label>
        <output htmlFor={id} className="slider-value">
          {v} s
        </output>
      </div>
      <input
        id={id}
        type="range"
        className="slider"
        min={min}
        max={max}
        step={step}
        value={v}
        style={{ '--pct': `${pct}%` } as CSSProperties}
        aria-valuetext={`${v} segundos`}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <div className="slider-ticks" aria-hidden>
        {ticks.map((d) => (
          <span key={d} className={d === v ? 'slider-ticks__on' : ''}>
            {d}
          </span>
        ))}
      </div>
    </div>
  );
}
