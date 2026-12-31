import type { ReactNode } from 'react';
import type { Settings } from '../types';
import { Switch } from '../components/Switch';
import { DurationSlider } from '../components/DurationSlider';
import { VersionInfo } from '../components/UpdateBanner';
import { tiltLabels } from '../lib/utils';

interface Props {
  settings: Settings;
  onChange: (s: Settings) => void;
  /** Copia de seguridad de las categorías. */
  backup: ReactNode;
}

// Valores fijos del deslizador (en segundos)
const MIN = 30;
const MAX = 150;
const STEP = 30;

export function SettingsScreen({ settings, onChange, backup }: Props) {
  const set = (patch: Partial<Settings>) => onChange({ ...settings, ...patch });
  const labels = tiltLabels(settings.invertTilt);

  return (
    <main className="screen settings-screen with-nav">
      <h1 className="page-title">Ajustes</h1>

      <section className="settings-group" aria-labelledby="g-partida">
        <h2 id="g-partida" className="settings-group__title">
          Partida
        </h2>
        <DurationSlider
          id="duration"
          label="Duración de la ronda"
          value={settings.duration}
          min={MIN}
          max={MAX}
          step={STEP}
          onChange={(duration) => set({ duration })}
        />
      </section>

      <section className="settings-group" aria-labelledby="g-controles">
        <h2 id="g-controles" className="settings-group__title">
          Controles
        </h2>
        <Switch
          id="invert"
          label="Invertir giro"
          description="Cambia qué dirección cuenta como acierto y cuál como pasar."
          checked={settings.invertTilt}
          onChange={(v) => set({ invertTilt: v })}
        />
        <div className="tilt-preview" aria-live="polite">
          <span className="tilt-preview__item">
            <span className="pill pill--ok">{labels.correct}</span> acierto
          </span>
          <span className="tilt-preview__item">
            <span className="pill pill--pass">{labels.pass}</span> pasar
          </span>
        </div>
      </section>

      <section className="settings-group" aria-labelledby="g-sonido">
        <h2 id="g-sonido" className="settings-group__title">
          Audio
        </h2>
        <Switch
          id="sound"
          label="Sonidos"
          checked={settings.sound}
          onChange={(v) => set({ sound: v })}
        />
      </section>

      {backup}
      <VersionInfo />
    </main>
  );
}
