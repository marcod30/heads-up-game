import { useEffect, useState, type CSSProperties } from 'react';
import { useWakeLock } from '../hooks/useWakeLock';
import { findCard, findCategories } from './data';
import { useDuelMusic, useDuelSounds, useEngineState, useFrame, useLocalEngine, usePreload } from './hooks';
import { CardImage } from './media';
import { remainingAt, TURN_LEAD_MS, type DuelPublic, type RoomState } from './net/protocol';
import { CategoryPicker, ClockChips, fmtClock, Section } from './ui';
import { enterPortraitFullscreen, exitFullscreen } from './device';
import type { CaraSettings } from './types';

interface Props {
  settings: CaraSettings;
  onSettings: (patch: Partial<CaraSettings>) => void;
  onExit: () => void;
}

/** Modo de un solo móvil: configuración, duelo a pantalla partida y resultado. */
export function LocalGame({ settings, onSettings, onExit }: Props) {
  const [playing, setPlaying] = useState(false);
  const [categoryIds, setCategoryIds] = useState<string[]>([]);
  const [names, setNames] = useState<[string, string]>(['Jugador 1', 'Jugador 2']);
  const [match, setMatch] = useState(0);
  const ready = usePreload(categoryIds);
  const cardCount = findCategories(categoryIds).reduce((n, c) => n + c.cards.length, 0);

  if (playing) {
    const clean: [string, string] = [names[0].trim() || 'Jugador 1', names[1].trim() || 'Jugador 2'];
    return (
      <LocalMatch
        key={match}
        names={clean}
        categoryIds={categoryIds}
        settings={settings}
        onRematch={() => setMatch((m) => m + 1)}
        onSetup={() => {
          void exitFullscreen();
          setPlaying(false);
        }}
        onExit={() => {
          void exitFullscreen();
          onExit();
        }}
      />
    );
  }

  const canStart = categoryIds.length > 0;
  return (
    <main className="screen cara-setup">
      <button className="back back--inline" onClick={onExit} aria-label="Volver">
        ←
      </button>
      <h1 className="page-title">En este móvil</h1>
      <p className="hint">
        Poned el móvil en la mesa entre los dos: cada uno ve su mitad de la pantalla. Cuando te toque, di en voz alta lo
        que ves y toca <strong>¡Acierto!</strong> para parar tu reloj y pasarle el turno al rival.
      </p>

      <Section title="Jugadores">
        <div className="names">
          {[0, 1].map((i) => (
            <input
              key={i}
              className="text-input"
              value={names[i]}
              maxLength={20}
              aria-label={`Nombre del jugador ${i + 1}`}
              onChange={(e) => setNames((n) => (i === 0 ? [e.target.value, n[1]] : [n[0], e.target.value]))}
            />
          ))}
        </div>
      </Section>

      <Section title="Tiempo por jugador">
        <ClockChips value={settings.clockSec} onChange={(clockSec) => onSettings({ clockSec })} />
      </Section>

      <Section title="Categorías">
        <CategoryPicker selected={categoryIds} onChange={setCategoryIds} />
      </Section>

      <div className={`play-bar ${canStart ? 'play-bar--visible' : ''} play-bar--bottom`}>
        <button
          className="btn-start play-bar__go"
          disabled={!ready}
          onClick={() => {
            void enterPortraitFullscreen();
            setPlaying(true);
          }}
        >
          {ready ? '¡Empezar!' : 'Preparando imágenes…'}
          <span className="play-bar__meta">
            {categoryIds.length === 1 ? '1 categoría' : `${categoryIds.length} categorías`} · {cardCount} imágenes
          </span>
        </button>
      </div>
    </main>
  );
}

interface MatchProps {
  names: [string, string];
  categoryIds: string[];
  settings: CaraSettings;
  onRematch: () => void;
  onSetup: () => void;
  onExit: () => void;
}

function LocalMatch({ names, categoryIds, settings, onRematch, onSetup, onExit }: MatchProps) {
  const engine = useLocalEngine(names, {
    variant: 'clock',
    format: 'knockout',
    clockSec: settings.clockSec,
    categoryIds,
  });
  const state = useEngineState(engine);

  useEffect(() => {
    engine.start();
  }, [engine]);

  // Con dos jugadores solo hay un duelo: al terminar, directo al resultado.
  useEffect(() => {
    if (state?.phase !== 'duelOver') return;
    const id = setTimeout(() => engine.next(), 1600);
    return () => clearTimeout(id);
  }, [state?.phase, engine]);

  if (!state?.duel) return <main className="screen loading-screen">Preparando…</main>;
  if (state.phase === 'final') {
    return <LocalResults state={state} onRematch={onRematch} onSetup={onSetup} onExit={onExit} />;
  }
  return (
    <LocalDuel
      state={state}
      settings={settings}
      onCorrect={(id) => engine.handle(id, { type: 'correct' })}
      onPass={(id) => engine.handle(id, { type: 'pass' })}
      onQuit={onSetup}
    />
  );
}

interface DuelProps {
  state: RoomState;
  settings: CaraSettings;
  onCorrect: (id: string) => void;
  onPass: (id: string) => void;
  onQuit: () => void;
}

function LocalDuel({ state, settings, onCorrect, onPass, onQuit }: DuelProps) {
  const d = state.duel!;
  const t = useFrame(!d.winner);
  const [confirmQuit, setConfirmQuit] = useState(false);
  useWakeLock(true);
  useDuelMusic(settings.music, d, !d.winner, t);
  useDuelSounds(settings.sound, d, t);
  const name = (id: string) => state.players.find((p) => p.id === id)?.name ?? '';

  useEffect(() => {
    if (!confirmQuit) return;
    const id = setTimeout(() => setConfirmQuit(false), 3000);
    return () => clearTimeout(id);
  }, [confirmQuit]);

  return (
    <main className="screen local-duel">
      <Half id="p2" top d={d} t={t} name={name} onCorrect={onCorrect} onPass={onPass} />
      <div className="local-duel__mid">
        <button
          className={`mini-btn ${confirmQuit ? 'mini-btn--danger' : ''}`}
          onClick={() => (confirmQuit ? onQuit() : setConfirmQuit(true))}
        >
          {confirmQuit ? '¿Salir? Toca otra vez' : '✕ Salir'}
        </button>
      </div>
      <Half id="p1" d={d} t={t} name={name} onCorrect={onCorrect} onPass={onPass} />
    </main>
  );
}

interface HalfProps {
  id: string;
  top?: boolean;
  d: DuelPublic;
  t: number;
  name: (id: string) => string;
  onCorrect: (id: string) => void;
  onPass: (id: string) => void;
}

/** Mitad de la pantalla de un jugador (la de arriba va girada para quien se sienta enfrente). */
function Half({ id, top, d, t, name, onCorrect, onPass }: HalfProps) {
  const rival = id === d.a ? d.b : d.a;
  const ms = remainingAt(d, id, t);
  const active = d.active === id && !d.winner;
  const started = t >= d.startsAt;
  const running = active && started && t >= d.runningSince;
  const locked = !!d.lock && d.lock.playerId === id && t < d.lock.until;
  const last = d.answers[d.answers.length - 1];
  const justAnswered = !!last && last.playerId === id && d.active !== id && t < d.runningSince - TURN_LEAD_MS + 1200;
  const card = findCard(d.cardId);
  const lockedCard = findCard(d.lock?.cardId);

  let body;
  if (d.winner) {
    body = <p className="half__big">{d.winner === id ? '¡Ganas! 🏆' : '¡Tiempo!'}</p>;
  } else if (!started) {
    body = (
      <>
        <p key={Math.ceil((d.startsAt - t) / 1000)} className="half__count">
          {Math.ceil((d.startsAt - t) / 1000)}
        </p>
        <p className="half__note">{d.active === id ? 'Empiezas tú' : `Empieza ${name(rival)}`}</p>
      </>
    );
  } else if (locked) {
    body = (
      <div className="lock">
        <p className="lock__title">Pasas…</p>
        <p className="lock__answer">Era: {lockedCard?.answer}</p>
        <p className="lock__count">{Math.ceil((d.lock!.until - t) / 1000)}</p>
      </div>
    );
  } else if (active && card) {
    body = <CardImage key={card.id} card={card} className="half__img" />;
  } else if (justAnswered) {
    body = <p className="half__big half__big--ok">✓ {findCard(last.cardId)?.answer}</p>;
  } else {
    body = <p className="half__note">Turno de {name(rival)}</p>;
  }

  return (
    <section
      className={`half ${top ? 'half--top' : ''} ${active ? 'half--active' : ''} ${ms < 10000 && active ? 'half--hot' : ''}`}
      style={{ '--accent': top ? '#4ecdc4' : '#ffcf3f' } as CSSProperties}
    >
      <header className="half__head">
        <span className="half__name">{name(id)}</span>
        <span className="half__clock">{fmtClock(ms)}</span>
      </header>
      <div className="half__body">{body}</div>
      <footer className="half__actions">
        {active && started && !locked && (
          <>
            <button className="act act--pass" disabled={!running} onClick={() => onPass(id)}>
              Pasar
            </button>
            <button className="act act--ok" disabled={!running} onClick={() => onCorrect(id)}>
              ¡Acierto!
            </button>
          </>
        )}
      </footer>
    </section>
  );
}

function LocalResults({
  state,
  onRematch,
  onSetup,
  onExit,
}: {
  state: RoomState;
  onRematch: () => void;
  onSetup: () => void;
  onExit: () => void;
}) {
  const d = state.duel!;
  const winner = state.players.find((p) => p.id === state.champion);
  return (
    <main className="screen results cara-results">
      <div className="results__score">
        <span className="results__trophy" aria-hidden>
          🏆
        </span>
        <span className="results__label">¡Gana {winner?.name}!</span>
        <span className="results__sub">Le sobraban {fmtClock(d.remaining[state.champion ?? ''] ?? 0)} s</span>
      </div>

      {state.players.map((p) => {
        const answers = d.answers.filter((r) => r.playerId === p.id);
        return (
          <section key={p.id} className="settings-group">
            <h2 className="settings-group__title">
              {p.name} · {answers.length} {answers.length === 1 ? 'acierto' : 'aciertos'}
            </h2>
            <ul className="results__list results__list--left">
              {answers.map((r) => (
                <li key={r.seq} className="result result--correct">
                  {findCard(r.cardId)?.emoji} {findCard(r.cardId)?.answer}
                </li>
              ))}
              {answers.length === 0 && <li className="result result--empty">Ninguno</li>}
            </ul>
          </section>
        );
      })}

      <div className="results__actions">
        <button className="btn-start" onClick={onRematch}>
          Revancha
        </button>
        <button className="btn-ghost" onClick={onSetup}>
          Cambiar categorías
        </button>
        <button className="btn-ghost" onClick={onExit}>
          Salir
        </button>
      </div>
    </main>
  );
}
