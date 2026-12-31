import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { toDataURL } from 'qrcode';
import { Switch } from '../components/Switch';
import { applyUpdate, useHoldUpdate } from '../lib/update';
import { useWakeLock } from '../hooks/useWakeLock';
import type { KeptCategory } from './customCategories';
import { findCard, findCategories } from './data';
import { useClientRoom, useDuelMusic, useDuelSounds, useFrame, useHostRoom, useSharedPhotos, type RoomHandle } from './hooks';
import { CardImage } from './media';
import {
  MIN_PLAYERS_FOR_OUTSIDE_JUDGE,
  remainingAt,
  turnLeadFor,
  usesJudge,
  type DuelPublic,
  type RoomState,
} from './net/protocol';
import { joinUrl } from './net/roomLink';
import type { NetFailure } from './net/transport';
import { playerId } from './settings';
import { PassIcon } from './icons';
import { Acts, CategoryPicker, ClockSlider, fmtClock, Section, Segmented } from './ui';
import type { CaraSettings } from './types';

interface EntryProps {
  name: string;
  settings: CaraSettings;
  onExit: () => void;
}

export function HostRoom({ name, settings, onExit }: EntryProps) {
  const me = useMemo(playerId, []);
  const room = useHostRoom(me, name, {
    variant: 'clock',
    format: 'knockout',
    clockSec: settings.clockSec,
    categoryIds: [],
    randomCategories: false,
    judge: true,
    judgeId: null,
    syncPhotos: settings.syncPhotos,
  });
  return <RoomScreen room={room} settings={settings} onExit={onExit} />;
}

interface JoinProps extends EntryProps {
  code: string;
  /** Se han guardado categorías del host al salir. */
  onKept: (kept: KeptCategory[]) => void;
}

export function JoinRoom({ code, name, settings, onExit, onKept }: JoinProps) {
  const me = useMemo(playerId, []);
  const room = useClientRoom(code, me, name, settings.keepPlayed, onKept);
  return <RoomScreen room={room} settings={settings} onExit={onExit} />;
}

interface ScreenProps {
  room: RoomHandle;
  settings: CaraSettings;
  onExit: () => void;
}

/** Qué se le dice al jugador según hasta dónde llegó la conexión. */
const FAILURES: Record<NetFailure, { title: string; text: string }> = {
  server: {
    title: 'No se llega al servidor',
    text: 'Este móvil no ha podido conectar con el servidor que pone en contacto a los jugadores. Comprueba que tiene internet y, si usas una VPN o un bloqueador de anuncios, desactívalo.',
  },
  host: {
    title: 'El host no contesta',
    text: 'La sala existe, pero el móvil del host no responde. Pedidle que tenga la sala abierta en pantalla y vuelve a intentarlo.',
  },
  oldApp: {
    title: 'Tienes que actualizar la app',
    text: 'Tu versión es más antigua que la del host y no se entienden entre sí. Al actualizar volverás a esta sala.',
  },
  oldHost: {
    title: 'El host tiene que actualizar la app',
    text: 'Su versión es más antigua que la tuya y no se entienden entre sí. Pedidle que cierre la app del todo, la vuelva a abrir con internet y cree otra sala.',
  },
  direct: {
    title: 'Los móviles no se ven entre sí',
    text: 'El host ha contestado, pero este móvil no consigue hablar con el suyo. Comprueba que está en la misma Wi-Fi que los demás, desactiva los datos móviles y la VPN y vuelve a intentarlo. Si la red es de invitados o de un hotel, compartid datos desde uno de los móviles y conectaos todos a él.',
  },
};

function RoomScreen({ room, settings, onExit }: ScreenProps) {
  const { state, status } = room;
  useWakeLock(true);
  useSharedPhotos(state?.poolIds ?? [], room);
  // Entre duelos se avisa de una versión nueva; en mitad de uno, estorbaría.
  const busy = status !== 'error' && (!state || state.phase === 'duel' || state.phase === 'sync');
  useHoldUpdate(busy ? 'hide' : 'ask', room.isHost ? 'Al actualizar se cerrará la sala.' : undefined);

  if (status === 'notfound') {
    return (
      <Problem title={`No hay ninguna sala ${room.code}`} onExit={onExit} onRetry={room.retry}>
        Comprueba el código. Si el host acaba de crearla, espera unos segundos y vuelve a intentarlo.
      </Problem>
    );
  }
  if (status === 'ended' && !room.isHost) {
    return (
      <Problem title="Se ha cerrado la sala" onExit={onExit}>
        {room.byeReason ?? 'Se ha perdido la conexión con el host.'}
      </Problem>
    );
  }
  if (status === 'error') {
    const { title, text } = FAILURES[room.failure];
    return (
      <Problem
        title={title}
        onExit={onExit}
        onRetry={room.failure === 'oldApp' ? () => void applyUpdate() : room.retry}
        retryLabel={room.failure === 'oldApp' ? 'Actualizar' : undefined}
      >
        {text}
      </Problem>
    );
  }
  if (!state) {
    return (
      <main className="screen cara-center">
        <div className="spinner" aria-hidden />
        <p>Conectando con la sala {room.code}…</p>
        <button className="btn-ghost" onClick={onExit}>
          Cancelar
        </button>
      </main>
    );
  }

  let content: ReactNode;
  if (state.phase === 'lobby') content = <Lobby room={room} state={state} onExit={onExit} />;
  else if (state.phase === 'sync') content = <PhotoSync room={room} state={state} />;
  else if (state.phase === 'duel') content = <OnlineDuel room={room} state={state} settings={settings} />;
  else if (state.phase === 'duelOver') content = <DuelOver room={room} state={state} />;
  else content = <Final room={room} state={state} onExit={onExit} />;

  return (
    <>
      {status === 'reconnecting' && <div className="net-banner">Reconectando con la sala…</div>}
      {content}
    </>
  );
}

function Problem({
  title,
  children,
  onExit,
  onRetry,
  retryLabel = 'Reintentar',
}: {
  title: string;
  children: ReactNode;
  onExit: () => void;
  onRetry?: () => void;
  retryLabel?: string;
}) {
  return (
    <main className="screen cara-center">
      <p className="cara-center__emoji" aria-hidden>
        📵
      </p>
      <h1 className="page-title">{title}</h1>
      <p className="hint">{children}</p>
      {onRetry && (
        <button className="btn-start" onClick={onRetry}>
          {retryLabel}
        </button>
      )}
      <button className="btn-ghost" onClick={onExit}>
        Volver
      </button>
    </main>
  );
}

const nameOf = (state: RoomState, id: string | null | undefined) =>
  state.players.find((p) => p.id === id)?.name ?? '¿?';

/** «🍕 Comida», o cadena vacía si no hay categoría. */
const categoryLabel = (id: string | null | undefined) => {
  const c = id ? findCategories([id])[0] : undefined;
  return c ? `${c.emoji} ${c.name}` : '';
};

/** Recuerda a quien ha perdido su duelo que ya está fuera y qué puede hacer. A los demás no les sale nada. */
function OutNote({ state, me }: { state: RoomState; me: string }) {
  if (!state.players.find((p) => p.id === me)?.out) return null;
  const { config } = state;
  // En 4 opciones no se vota ni hay juez; con un juez fijo, el papel no le va a tocar a nadie más.
  const canJudge = usesJudge(config) && !config.judgeId;
  return (
    <p className="duel-meta duel-meta--out">
      ❌ Estás eliminado.
      {config.variant === 'clock' && ` Aún puedes votar respuestas${canJudge ? ' y ser juez' : ''}.`}
    </p>
  );
}

/** Botón de salir que pide un segundo toque para confirmar. */
function LeaveButton({ onLeave, label = 'Salir de la sala' }: { onLeave: () => void; label?: string }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const id = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(id);
  }, [armed]);
  return (
    <button className={`btn-ghost ${armed ? 'btn-ghost--danger' : ''}`} onClick={() => (armed ? onLeave() : setArmed(true))}>
      {armed ? '¿Seguro? Toca otra vez' : label}
    </button>
  );
}

// ---------- Sala de espera ----------

function RoomQr({ url }: { url: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    toDataURL(url, { margin: 1, width: 240, color: { dark: '#14121f', light: '#ffffff' } })
      .then((s) => !cancelled && setSrc(s))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [url]);
  return src ? <img className="qr" src={src} alt="Código QR para unirse a la sala" /> : <div className="qr qr--empty" />;
}

function ShareButton({ url, code }: { url: string; code: string }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Cara a Cara', text: `Únete a mi sala de Cara a Cara: ${code}`, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* cancelado */
    }
  };
  return (
    <button className="mini-btn" onClick={() => void share()}>
      {copied ? '¡Enlace copiado!' : '🔗 Compartir enlace'}
    </button>
  );
}

function Lobby({ room, state, onExit }: { room: RoomHandle; state: RoomState; onExit: () => void }) {
  const { engine, isHost } = room;
  const c = state.config;
  const contenders = state.players.filter((p) => p.online);
  const outdated = contenders.filter((p) => p.outdated).map((p) => p.name);
  const cats = findCategories(c.categoryIds);
  const ready = engine?.canStart() ?? false;
  const withJudge = usesJudge(c);
  // Con dos jugadores no hay nadie fuera del duelo: arbitra el rival de quien juega, y no se puede elegir juez fijo.
  const outsideJudge = contenders.length >= MIN_PLAYERS_FOR_OUTSIDE_JUDGE;
  const fixedJudge = withJudge && outsideJudge ? c.judgeId : null;
  const reason =
    contenders.length < 2
      ? 'Hace falta al menos otro jugador.'
      : cats.length === 0 && !c.randomCategories
        ? 'Elige al menos una categoría.'
        : '';
  const categorySummary = c.randomCategories
    ? '🎲 Una categoría al azar en cada duelo'
    : cats.length
      ? cats.map((x) => `${x.emoji} ${x.name}`).join(' · ') + (cats.length > 1 ? ' (una por duelo)' : '')
      : 'Categorías sin elegir';
  const judgeSummary = !withJudge
    ? null
    : fixedJudge
      ? `⚖️ Juez: ${nameOf(state, fixedJudge)} (no juega)`
      : outsideJudge
        ? '⚖️ Juez por turnos: arbitra quien no juega el duelo'
        : '⚖️ Juez por turnos: arbitra el rival y cambia con cada acierto';
  const url = room.code ? joinUrl(room.code) : '';

  return (
    <main className="screen cara-setup lobby">
      <h1 className="page-title">Sala</h1>

      {isHost ? (
        <div className="room-code-box">
          <div className="room-code-box__text">
            <span className="hint">Código de la sala</span>
            <span className="room-code">{room.status === 'open' ? room.code : '····'}</span>
            {room.status === 'open' ? (
              <ShareButton url={url} code={room.code} />
            ) : (
              <span className="hint">Abriendo la sala…</span>
            )}
          </div>
          {room.status === 'open' && <RoomQr url={url} />}
        </div>
      ) : (
        <p className="room-code-line">
          Sala <strong>{room.code}</strong>
        </p>
      )}

      <Section title={`Jugadores (${contenders.length})`}>
        <ul className="player-list">
          {contenders.map((p) => (
            <li key={p.id} className="player-list__item">
              <span className="avatar" aria-hidden>
                {p.name.slice(0, 1).toUpperCase()}
              </span>
              <span className="player-list__name">
                {p.name}
                {p.id === room.me && <span className="tag">Tú</span>}
                {p.id === state.hostId && <span className="tag tag--host">Host</span>}
                {p.id === fixedJudge && <span className="tag tag--judge">Juez</span>}
                {p.outdated && <span className="tag tag--old">Versión antigua</span>}
              </span>
            </li>
          ))}
        </ul>
        {(outdated.length > 0 || room.hostOutdated) && (
          <p className="notice notice--warn">
            {room.hostOutdated ? 'El host tiene' : `${new Intl.ListFormat('es').format(outdated)} ${outdated.length > 1 ? 'tienen' : 'tiene'}`} una
            versión antigua de la app. Se puede jugar, pero algo podría fallar. Para actualizar hay que cerrar la app del
            todo y volver a abrirla con internet.
          </p>
        )}
      </Section>

      {isHost && engine ? (
        <>
          <Section title="Modo de juego">
            <Segmented
              label="Modo de juego"
              value={c.variant}
              onChange={(variant) => engine.setConfig({ variant })}
              options={[
                { value: 'clock', label: '🗣️ En voz alta', desc: 'Se responde hablando; el resto vota si vale.' },
                { value: 'quiz', label: '🔢 4 opciones', desc: 'Toca la respuesta correcta entre cuatro.' },
              ]}
            />
          </Section>
          {c.variant === 'clock' && (
            <Section title="Juez">
              <Switch
                id="room-judge"
                label="Jugar con juez"
                description="El juez ve la respuesta y marca si aciertan o pasan. Los demás jugadores solo ven la imagen y los relojes."
                checked={withJudge}
                onChange={(judge) => engine.setConfig({ judge })}
              />
              {withJudge && !outsideJudge && (
                <p className="hint">
                  Con dos jugadores, el juez es el rival de quien juega: os turnáis cada vez que alguien acierta.
                </p>
              )}
              {withJudge && outsideJudge && (
                <>
                  <div className="chips judge-pick" role="radiogroup" aria-label="Quién hace de juez">
                    <button
                      role="radio"
                      aria-checked={!c.judgeId}
                      className={`chip ${!c.judgeId ? 'chip--on' : ''}`}
                      onClick={() => engine.setConfig({ judgeId: null })}
                    >
                      🔄 Por turnos
                    </button>
                    {contenders.map((p) => (
                      <button
                        key={p.id}
                        role="radio"
                        aria-checked={c.judgeId === p.id}
                        className={`chip ${c.judgeId === p.id ? 'chip--on' : ''}`}
                        onClick={() => engine.setConfig({ judgeId: p.id })}
                      >
                        {p.name}
                        {p.id === room.me && ' (tú)'}
                      </button>
                    ))}
                  </div>
                  <p className="hint">
                    {c.judgeId
                      ? `${nameOf(state, c.judgeId)} arbitra todos los duelos y no juega.`
                      : 'En cada duelo arbitra uno de los que no juegan, por turnos.'}
                  </p>
                </>
              )}
            </Section>
          )}
          <Section title="Duelos">
            <Segmented
              label="Formato de los duelos"
              value={c.format}
              onChange={(format) => engine.setConfig({ format })}
              options={[
                { value: 'knockout', label: '🏆 Eliminatoria', desc: 'Quien pierde queda fuera.' },
                { value: 'king', label: '👑 Rey de la pista', desc: 'El ganador se queda y recibe al siguiente.' },
              ]}
            />
          </Section>
          <Section title="Reloj">
            <ClockSlider id="room-clock" value={c.clockSec} onChange={(clockSec) => engine.setConfig({ clockSec })} />
          </Section>
          <Section title="Categorías">
            <CategoryPicker
              multiple
              selected={c.categoryIds}
              random={c.randomCategories}
              onChange={(categoryIds) => engine.setConfig({ categoryIds, randomCategories: false })}
              onRandomChange={(randomCategories) => engine.setConfig({ randomCategories, categoryIds: [] })}
            />
          </Section>

          {room.pendingPhotos > 0 && (
            <p className="hint" role="status">
              📤 Enviando fotos a los demás móviles: faltan {room.pendingPhotos}. Puedes empezar ya:{' '}
              {c.syncPhotos ? 'cada duelo esperará a que estén las suyas.' : 'el resto llega durante la partida.'}
            </p>
          )}

          <div className="play-bar play-bar--visible play-bar--bottom">
            <button className="btn-start play-bar__go" disabled={!ready} onClick={() => engine.start()}>
              ¡Empezar!
              <span className="play-bar__meta">{reason ||
                  `${contenders.length - (fixedJudge ? 1 : 0)} jugadores${fixedJudge ? ' + juez' : ''} · ${c.clockSec} s`}</span>
            </button>
          </div>
        </>
      ) : (
        <Section title="Partida">
          <div className="summary">
            <p>{c.variant === 'quiz' ? '🔢 4 opciones' : '🗣️ En voz alta, con votos'}</p>
            {judgeSummary && <p>{judgeSummary}</p>}
            <p>{c.format === 'knockout' ? '🏆 Eliminatoria' : '👑 Rey de la pista'}</p>
            <p>⏱️ {c.clockSec} s por jugador</p>
            <p>{categorySummary}</p>
          </div>
          <p className="waiting">Esperando a que {nameOf(state, state.hostId)} empiece la partida…</p>
        </Section>
      )}

      <LeaveButton onLeave={onExit} label={isHost ? 'Cerrar la sala' : 'Salir de la sala'} />
    </main>
  );
}

// ---------- Envío de imágenes antes del duelo ----------

function PhotoSync({ room, state }: { room: RoomHandle; state: RoomState }) {
  const { a, b, categoryId, players } = state.sync!;
  // El host es quien las envía: si contara, el progreso no empezaría en cero.
  const receivers = players.filter((p) => p.id !== state.hostId);
  const done = receivers.reduce((n, p) => n + p.done, 0);
  const total = receivers.reduce((n, p) => n + p.total, 0);
  const percent = total ? Math.floor((done / total) * 100) : 0;
  return (
    <main className="screen cara-center">
      <OutNote state={state} me={room.me} />
      <div className="duel-intro">
        <p className="duel-intro__vs">
          {nameOf(state, a)} <span>vs</span> {nameOf(state, b)}
        </p>
        <p className="duel-intro__cat">{categoryLabel(categoryId)}</p>
      </div>
      <div className="spinner" aria-hidden />
      <div className="sync">
        <p className="sync__title">Transmitiendo imágenes… {percent} %</p>
        <div
          className="sync__bar"
          role="progressbar"
          aria-label="Imágenes transmitidas"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
        >
          <span style={{ width: `${percent}%` }} />
        </div>
      </div>
      <ul className="player-list">
        {players.map((p) => (
          <li key={p.id} className="player-list__item">
            <span className="player-list__name">
              {nameOf(state, p.id)}
              {p.id === room.me && <span className="tag">Tú</span>}
            </span>
            <span className="sync__count">
              {p.ready
                ? '✓ Listo'
                : state.players.find((x) => x.id === p.id)?.online
                  ? `${p.done} de ${p.total}`
                  : 'Sin conexión'}
            </span>
          </li>
        ))}
      </ul>
      {room.isHost && room.engine ? (
        <button className="btn-ghost" onClick={() => room.engine!.endSync()}>
          Empezar sin esperar
        </button>
      ) : (
        <p className="waiting">El duelo empezará cuando todos estén listos.</p>
      )}
    </main>
  );
}

// ---------- Duelo ----------

function Scoreboard({ state, d, now, me }: { state: RoomState; d: DuelPublic; now: number; me: string }) {
  return (
    <div className="scoreboard">
      {[d.a, d.b].map((id) => {
        const ms = remainingAt(d, id, now);
        const active = d.active === id && !d.winner && now >= d.startsAt;
        return (
          <div
            key={id}
            className={`score ${active ? 'score--active' : ''} ${active && ms < 10000 ? 'score--hot' : ''}`}
          >
            <span className="score__name">
              {nameOf(state, id)}
              {id === me && ' (tú)'}
            </span>
            <span className="score__clock">{fmtClock(ms)}</span>
          </div>
        );
      })}
    </div>
  );
}

function OnlineDuel({ room, state, settings }: { room: RoomHandle; state: RoomState; settings: CaraSettings }) {
  const d = state.duel!;
  useFrame(true);
  const now = room.hostNow();
  useDuelMusic(settings.music, d, state.config.clockSec, now);
  useDuelSounds(settings, d, now);

  const me = room.me;
  const isDuelist = me === d.a || me === d.b;
  const isJudge = !!d.judge && d.judge === me;
  const myTurn = d.active === me;
  const started = now >= d.startsAt;
  const running = started && now >= d.runningSince;
  const locked = !!d.lock && now < d.lock.until;
  const card = findCard(d.cardId);
  const quiz = state.config.variant === 'quiz';
  const activeName = nameOf(state, d.active);
  // En voz alta, marca el acierto o el pase el juez si lo hay; si no, el propio jugador activo.
  const canMark = !quiz && (d.judge ? isJudge : myTurn);
  // En voz alta: pausa tras un acierto (se ve la respuesta) antes de que corra el reloj del rival.
  const paused = !quiz && started && !locked && !running;
  const lastAnswer = d.answers[d.answers.length - 1];

  // 4 opciones: respuesta acertada justo antes del cambio de turno
  const flashUntil = d.runningSince - turnLeadFor('quiz') + 1300;
  const flash =
    quiz && now < flashUntil && d.lastPick?.correct ? { who: d.lastPick.playerId, answer: d.lastPick.answer } : null;

  let center: ReactNode;
  if (!started) {
    center = (
      <div className="duel-intro">
        <p className="duel-intro__vs">
          {nameOf(state, d.a)} <span>vs</span> {nameOf(state, d.b)}
        </p>
        <p className="duel-intro__cat">{categoryLabel(d.categoryId)}</p>
        <p key={Math.ceil((d.startsAt - now) / 1000)} className="half__count">
          {Math.ceil((d.startsAt - now) / 1000)}
        </p>
        <p className="half__note">{myTurn ? '¡Empiezas tú!' : `Empieza ${activeName}`}</p>
        {isJudge && (
          <p className="hint">
            {isDuelist
              ? `Eres el juez mientras juega ${activeName}: verás la respuesta debajo de cada imagen.`
              : 'Eres el juez: verás la respuesta debajo de cada imagen.'}
          </p>
        )}
      </div>
    );
  } else if (locked) {
    const lc = findCard(d.lock!.cardId);
    const mine = d.lock!.playerId === me;
    const who = nameOf(state, d.lock!.playerId);
    const title =
      d.lock!.reason === 'pass'
        ? mine
          ? 'Pasas'
          : `${who} pasa`
        : `${mine ? 'Fallas' : `${who} falla`}: «${d.lock!.picked}»`;
    center = (
      <div className="lock">
        {lc && <CardImage card={lc} className="lock__img" />}
        <p className="lock__title">{title}</p>
        <p className="lock__answer">Era: {lc?.answer}</p>
        <p className="lock__count">{Math.ceil((d.lock!.until - now) / 1000)}</p>
      </div>
    );
  } else if (paused) {
    const secs = Math.ceil((d.runningSince - now) / 1000);
    center = (
      <div className="turn-pause">
        {lastAnswer && (
          <p className="turn-pause__ok">
            ✓ {lastAnswer.playerId === me ? 'Aciertas' : nameOf(state, lastAnswer.playerId)}:{' '}
            <strong>{findCard(lastAnswer.cardId)?.answer}</strong>
          </p>
        )}
        <p className={`turn ${myTurn ? 'turn--me' : ''}`}>
          {myTurn ? '¡Te toca!' : `Turno de ${activeName}${isJudge && isDuelist ? ' · ⚖️ Ahora arbitras tú' : ''}`}
        </p>
        <p key={secs} className="half__count">
          {secs}
        </p>
      </div>
    );
  } else if (isJudge && card) {
    // Sin el turno en texto: ya lo marca el reloj encendido, y así la respuesta puede ir más grande.
    center = (
      <div className="judge">
        <CardImage key={card.id} card={card} className="judge__img" />
        <p
          className="judge__answer"
          style={{ '--longest': Math.max(...card.answer.split(/\s+/).map((w) => w.length)) } as CSSProperties}
        >
          {card.answer}
        </p>
      </div>
    );
  } else {
    center = (
      <>
        <p className={`turn ${myTurn ? 'turn--me' : ''}`}>{myTurn ? '¡Tu turno!' : `Turno de ${activeName}`}</p>
        {card ? (
          <CardImage key={card.id} card={card} className="duel-img" />
        ) : (
          <p className="waiting">Recibiendo la categoría…</p>
        )}
        {flash && (
          <p className="flash-ok">
            ✓ {nameOf(state, flash.who)}: {flash.answer}
          </p>
        )}
      </>
    );
  }

  let controls: ReactNode = null;
  if (quiz) {
    if (started && !locked && myTurn) {
      controls = (
        <div className="options">
          {d.options?.map((o) => (
            <button key={o} className="option" disabled={!running} onClick={() => room.act({ type: 'pick', answer: o })}>
              {o}
            </button>
          ))}
          <button className="act act--pass options__pass" disabled={!running} onClick={() => room.act({ type: 'pass' })}>
            <PassIcon />
            Pasar
          </button>
        </div>
      );
    } else if (started && !locked) {
      controls = (
        <div className="options options--readonly">
          {d.options?.map((o) => (
            <span key={o} className="option">
              {o}
            </span>
          ))}
        </div>
      );
    }
  } else if (canMark) {
    // El juez los ve también (apagados) en la cuenta atrás, para saber dónde van a estar.
    if ((started || isJudge) && !locked) {
      controls = (
        <Acts
          okLabel={isJudge ? '¡Acierto!' : '¡Lo sé!'}
          disabled={!running || (isJudge && !card)}
          onPass={() => room.act({ type: 'pass' })}
          onCorrect={() => room.act({ type: 'correct' })}
        />
      );
    }
  } else if (!isDuelist) {
    controls = <VotePanel room={room} state={state} d={d} />;
  }

  let role = '';
  if (isJudge) role = ' · ⚖️ Eres el juez';
  else if (d.judge) role = ` · ⚖️ Juez: ${nameOf(state, d.judge)}`;
  if (!isDuelist && !isJudge) role += ' · Eres público';

  return (
    <main className="screen online-duel">
      <header>
        <p className="duel-meta">
          Duelo {state.duelNumber}
          {state.config.format === 'knockout' && ` · Ronda ${state.round}`}
          {` · ${categoryLabel(d.categoryId)}`}
          {role}
        </p>
        <OutNote state={state} me={me} />
      </header>
      <Scoreboard state={state} d={d} now={now} me={me} />
      <div className="duel-center">{center}</div>
      <div className="duel-controls">{controls}</div>
    </main>
  );
}

function VotePanel({ room, state, d }: { room: RoomHandle; state: RoomState; d: DuelPublic }) {
  const last = d.answers[d.answers.length - 1];
  if (!last) {
    return (
      <p className="hint vote-hint">
        {d.judge
          ? 'Cuando el juez dé por buena una respuesta, podrás votar si lo era.'
          : 'Cuando alguien diga su respuesta y pare el reloj, podrás votar si era buena.'}
      </p>
    );
  }
  const card = findCard(last.cardId);
  const mine = last.votes[room.me];
  const votes = Object.values(last.votes);
  const good = votes.filter((v) => v === 'good').length;
  const bad = votes.length - good;
  return (
    <div className="vote">
      <p className="vote__q">¿Ha acertado {nameOf(state, last.playerId)}?</p>
      <p className="vote__answer">
        Respuesta: <strong>{card?.answer}</strong>
      </p>
      <div className="vote__btns">
        <button
          className={`vote__btn vote__btn--good ${mine === 'good' ? 'vote__btn--on' : ''}`}
          onClick={() => room.act({ type: 'vote', seq: last.seq, value: 'good' })}
        >
          👍 Buena · {good}
        </button>
        <button
          className={`vote__btn vote__btn--bad ${mine === 'bad' ? 'vote__btn--on' : ''}`}
          onClick={() => room.act({ type: 'vote', seq: last.seq, value: 'bad' })}
        >
          👎 Mala · {bad}
        </button>
      </div>
    </div>
  );
}

// ---------- Fin de duelo y final ----------

function DuelOver({ room, state }: { room: RoomHandle; state: RoomState }) {
  const d = state.duel!;
  const winner = d.winner!;
  const loser = winner === d.a ? d.b : d.a;
  const quiz = state.config.variant === 'quiz';
  const left = state.players.filter((p) => !p.out && !p.spectator).length;
  const nextCategory = categoryLabel(state.nextCategoryId);
  const upcoming = state.next
    ? `A continuación: ${nameOf(state, state.next[0])} vs ${nameOf(state, state.next[1])}`
    : state.config.format === 'knockout' && left > 1
      ? 'Siguiente ronda'
      : 'Se acabaron los duelos';
  const finished = upcoming === 'Se acabaron los duelos';

  return (
    <main className="screen results cara-results">
      {!finished && <OutNote state={state} me={room.me} />}
      <div className="results__score">
        <span className="results__trophy" aria-hidden>
          {winner === room.me ? '🏆' : loser === room.me ? '⌛' : '⚔️'}
        </span>
        <span className="results__label">
          {winner === room.me ? '¡Has ganado el duelo!' : `Gana ${nameOf(state, winner)}`}
        </span>
        <span className="results__sub">
          {nameOf(state, loser)} se ha quedado sin tiempo · a {nameOf(state, winner)} le sobraban{' '}
          {fmtClock(d.remaining[winner])} s
        </span>
      </div>

      {!quiz &&
        [d.a, d.b].map((id) => {
          const answers = d.answers.filter((r) => r.playerId === id);
          return (
            <section key={id} className="settings-group">
              <h2 className="settings-group__title">
                {nameOf(state, id)} · {answers.length} {answers.length === 1 ? 'respuesta' : 'respuestas'}
              </h2>
              <ul className="answer-list">
                {answers.map((r) => {
                  const v = Object.values(r.votes);
                  const good = v.filter((x) => x === 'good').length;
                  return (
                    <li key={r.seq} className="answer-list__item">
                      <span>{findCard(r.cardId)?.answer}</span>
                      <span className="answer-list__votes">
                        👍 {good} · 👎 {v.length - good}
                      </span>
                    </li>
                  );
                })}
                {answers.length === 0 && <li className="answer-list__item answer-list__item--empty">Ninguna</li>}
              </ul>
            </section>
          );
        })}

      {state.bye && state.config.format === 'knockout' && (
        <p className="hint">{nameOf(state, state.bye)} pasa de ronda sin jugar (número impar de jugadores).</p>
      )}

      <div className="results__actions">
        <p className="waiting">
          {upcoming}
          {!finished && nextCategory && ` · ${nextCategory}`}
        </p>
        {room.isHost && room.engine ? (
          <button className="btn-start" onClick={() => room.engine!.next()}>
            {finished ? 'Ver la clasificación' : 'Siguiente duelo'}
          </button>
        ) : (
          <p className="waiting">Esperando a {nameOf(state, state.hostId)}…</p>
        )}
      </div>
    </main>
  );
}

function Final({ room, state, onExit }: { room: RoomHandle; state: RoomState; onExit: () => void }) {
  const quiz = state.config.variant === 'quiz';
  const rows = [...state.players]
    .filter((p) => !p.spectator)
    .sort((a, b) => Number(b.id === state.champion) - Number(a.id === state.champion) || b.wins - a.wins || b.correct - a.correct);
  return (
    <main className="screen results cara-results">
      <div className="results__score">
        <span className="results__trophy" aria-hidden>
          👑
        </span>
        <span className="results__label">
          {state.champion === room.me ? '¡Has ganado la partida!' : `¡${nameOf(state, state.champion)} gana la partida!`}
        </span>
      </div>

      <table className="standings">
        <thead>
          <tr>
            <th scope="col">Jugador</th>
            <th scope="col">Duelos</th>
            <th scope="col">Aciertos</th>
            {!quiz && <th scope="col">Votos</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((p) => (
            <tr key={p.id} className={p.id === state.champion ? 'standings__champ' : ''}>
              <td>
                {p.name}
                {p.id === room.me && ' (tú)'}
              </td>
              <td>{p.wins}</td>
              <td>{p.correct}</td>
              {!quiz && (
                <td>
                  👍 {p.good} · 👎 {p.bad}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>

      <div className="results__actions">
        {room.isHost && room.engine && (
          <>
            <button className="btn-start" onClick={() => room.engine!.start()}>
              Jugar otra vez
            </button>
            <button className="btn-ghost" onClick={() => room.engine!.backToLobby()}>
              Cambiar ajustes
            </button>
          </>
        )}
        {!room.isHost && <p className="waiting">Esperando a {nameOf(state, state.hostId)}…</p>}
        <LeaveButton onLeave={onExit} label={room.isHost ? 'Cerrar la sala' : 'Salir de la sala'} />
      </div>
    </main>
  );
}
