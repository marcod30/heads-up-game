import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { RoomEngine } from './engine';
import { allCategories, findCategories, setRoomCategories, subscribeCategories } from './data';
import { dropUnusedPhotos, keepCategories, type KeptCategory } from './customCategories';
import { missingPhotos, preloadImages } from './media';
import { DuelMusic } from './music';
import { sounds } from '../lib/sound';
import { buzzer, countdownBeat, countdownGo, ding } from './sfx';
import { vibrate } from '../lib/utils';
import type { PhotoReport } from './net/photoChannel';
import { ClientTransport, HostTransport, type NetStatus } from './net/transport';
import type { ImageCategory } from './types';
import { clockNow, remainingAt, type Action, type DuelPublic, type RoomConfig, type RoomState } from './net/protocol';

/** Vuelve a pintar en cada fotograma mientras `active` (para los relojes). */
export function useFrame(active: boolean): number {
  const [t, setT] = useState(clockNow);
  useEffect(() => {
    if (!active) return;
    let id = 0;
    const loop = () => {
      setT(clockNow());
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [active]);
  return t;
}

export function useOnline(): boolean {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);
  return online;
}

/** Descarga las fotos de las categorías elegidas. Devuelve true cuando están listas. */
export function usePreload(categoryIds: string[]): boolean {
  const key = categoryIds.join(',');
  const [readyKey, setReadyKey] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    void preloadImages(findCategories(key ? key.split(',') : []).flatMap((c) => c.cards)).then(
      () => !cancelled && setReadyKey(key),
    );
    return () => {
      cancelled = true;
    };
  }, [key]);
  return readyKey === key;
}

/** Categorías que se pueden elegir en este móvil: las del usuario (o las del host, en su sala) y las de serie. */
export function useCategories(): ImageCategory[] {
  return useSyncExternalStore(subscribeCategories, allCategories);
}

const NONE: string[] = [];

/**
 * En red: prepara las categorías de la partida. Al host se le piden los datos de las que ha creado él
 * y, cuando se conocen todas, las fotos que no se hayan podido preparar en este móvil.
 */
export function useSharedPhotos(
  poolIds: string[],
  { needPhotos, needCategories }: Pick<RoomHandle, 'needPhotos' | 'needCategories'>,
) {
  const known = useCategories();
  const unknownKey = poolIds.filter((id) => !known.some((c) => c.id === id)).join(',');
  useEffect(() => {
    needCategories(unknownKey ? unknownKey.split(',') : NONE);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unknownKey]);

  const ids = unknownKey ? NONE : poolIds;
  const ready = usePreload(ids);
  const key = ids.join(',');
  useEffect(() => {
    if (!ready || !key) return;
    const cats = key.split(',');
    needPhotos({ ids: missingPhotos(findCategories(cats).flatMap((c) => c.cards)), cats });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, key]);
}

const noopSubscribe = () => () => {};
const nullSnapshot = () => null;

/** Hace avanzar los relojes del motor (fin de bloqueos y de tiempo). */
function useEngineTicker(engine: RoomEngine | null) {
  useEffect(() => {
    if (!engine) return;
    const id = setInterval(() => engine.tick(), 50);
    return () => clearInterval(id);
  }, [engine]);
}

export function useEngineState(engine: RoomEngine | null): RoomState | null {
  return useSyncExternalStore(engine?.subscribe ?? noopSubscribe, engine?.getSnapshot ?? nullSnapshot);
}

/** Partida en un solo móvil: el motor vive aquí mismo, sin red. */
export function useLocalEngine(names: [string, string], config: RoomConfig) {
  const [engine] = useState(() => {
    const e = new RoomEngine({ id: 'p1', name: names[0] }, config);
    e.addPlayer('p2', names[1]);
    return e;
  });
  useEngineTicker(engine);
  return engine;
}

export interface RoomHandle {
  state: RoomState | null;
  status: NetStatus;
  code: string;
  me: string;
  isHost: boolean;
  /** Hora del host según este móvil. */
  hostNow: () => number;
  act: (a: Action) => void;
  engine: RoomEngine | null;
  byeReason: string | null;
  retry: () => void;
  /** Pide al host los datos de las categorías que ha creado él. */
  needCategories: (ids: string[]) => void;
  /** Este móvil ya ha preparado sus fotos: pide al host las que le faltan. */
  needPhotos: (report: PhotoReport) => void;
  /** Host: fotos que le faltan al móvil que va más atrasado. */
  pendingPhotos: number;
}

export function useHostRoom(me: string, name: string, config: RoomConfig): RoomHandle {
  const [room, setRoom] = useState<{ engine: RoomEngine; transport: HostTransport } | null>(null);
  const [net, setNet] = useState<{ status: NetStatus; code: string }>({ status: 'connecting', code: '' });
  const [pendingPhotos, setPendingPhotos] = useState(0);
  const initial = useRef({ name, config });

  useEffect(() => {
    const engine = new RoomEngine({ id: me, name: initial.current.name }, initial.current.config);
    const transport = new HostTransport(engine, (status, code) => setNet({ status, code }), setPendingPhotos);
    transport.start();
    setRoom({ engine, transport });
    return () => transport.close();
  }, [me]);

  useEngineTicker(room?.engine ?? null);
  const state = useEngineState(room?.engine ?? null);

  return {
    state,
    status: net.status,
    code: net.code,
    me,
    isHost: true,
    hostNow: clockNow,
    act: (a) => room?.engine.handle(me, a),
    engine: room?.engine ?? null,
    byeReason: null,
    retry: () => room?.transport.start(),
    needCategories: () => {},
    needPhotos: (report) => room?.transport.photosPrepared(report.cats),
    pendingPhotos,
  };
}

/**
 * Sala de otro. Al salir se borran sus categorías y sus fotos; con `keepPlayed`, las que se hayan jugado
 * y no se tengan ya se guardan como propias, y se avisa con `onKept`.
 */
export function useClientRoom(
  code: string,
  me: string,
  name: string,
  keepPlayed: boolean,
  onKept: (kept: KeptCategory[]) => void,
): RoomHandle {
  const [state, setState] = useState<RoomState | null>(null);
  const [status, setStatus] = useState<NetStatus>('connecting');
  const [byeReason, setByeReason] = useState<string | null>(null);
  const ref = useRef<ClientTransport | null>(null);
  const playedIds = useRef<string[]>([]);
  const kept = useRef<KeptCategory[]>([]);

  const phase = state?.phase;
  const duelNumber = state?.duelNumber;
  useEffect(() => {
    playedIds.current = state?.playedIds ?? [];
    if (!keepPlayed) return;
    void keepCategories(findCategories(playedIds.current), false).then(
      (list) => kept.current.push(...list),
      () => {},
    );
    // Basta con mirarlo al empezar y al acabar cada duelo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, duelNumber, keepPlayed]);

  useEffect(() => {
    const t = new ClientTransport(code, me, name, { onState: setState, onStatus: setStatus, onBye: setByeReason });
    ref.current = t;
    setRoomCategories([]);
    t.connect();
    return () => {
      t.close();
      const played = keepPlayed ? findCategories(playedIds.current) : [];
      setRoomCategories(null);
      void keepCategories(played, true)
        .catch(() => [])
        .then((list) => {
          const all = [...kept.current, ...list];
          kept.current = [];
          if (all.length) onKept(all);
          return dropUnusedPhotos();
        });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, me, name]);

  return {
    state,
    status,
    code,
    me,
    isHost: false,
    hostNow: () => clockNow() + (ref.current?.offset ?? 0),
    act: (a) => ref.current?.act(a),
    engine: null,
    byeReason,
    retry: () => ref.current?.retry(),
    needCategories: (ids) => ref.current?.needCategories(ids),
    needPhotos: (report) => ref.current?.needPhotos(report),
    pendingPhotos: 0,
  };
}

/** Música durante el duelo, desde que acaba la cuenta atrás; se acelera cuando al jugador activo le quedan menos de 10 s. */
export function useDuelMusic(enabled: boolean, duel: DuelPublic | null, playing: boolean, hostNow: number) {
  const music = useRef<DuelMusic | null>(null);
  const on = enabled && playing && !!duel && hostNow >= duel.startsAt;
  useEffect(() => {
    if (!on) return;
    music.current ??= new DuelMusic();
    music.current.start();
    return () => music.current?.stop();
  }, [on]);
  const hot = !!duel && !duel.winner && hostNow >= duel.startsAt && remainingAt(duel, duel.active, hostNow) < 10000;
  useEffect(() => {
    music.current?.setHot(hot);
  }, [hot]);
}

/** Sonidos y vibración ante los cambios del duelo: «¡ding!» al acertar, zumbador al pasar o fallar, cuenta atrás, tic en los últimos segundos y final. */
export function useDuelSounds(enabled: boolean, duel: DuelPublic | null, hostNow: number) {
  const prev = useRef<DuelPublic | null>(null);
  const lastTick = useRef<number | null>(null);
  useEffect(() => {
    const p = prev.current;
    prev.current = duel;
    if (!enabled || !duel || !p || p.a !== duel.a || p.b !== duel.b) return;
    if (duel.winner && !p.winner) {
      sounds.end();
      vibrate([80, 60, 80]);
    } else if (duel.active !== p.active) {
      ding();
      vibrate(60);
    } else if (duel.lock && duel.lock !== p.lock && (!p.lock || p.lock.until !== duel.lock.until)) {
      buzzer();
      vibrate([30, 40, 30]);
    }
  }, [enabled, duel]);

  // Tic en los últimos 5 segundos y en la cuenta atrás
  const secs =
    duel && !duel.winner
      ? hostNow < duel.startsAt
        ? Math.ceil((duel.startsAt - hostNow) / 1000)
        : Math.ceil(remainingAt(duel, duel.active, hostNow) / 1000)
      : null;
  useEffect(() => {
    if (!enabled || secs === null || secs === lastTick.current) return;
    lastTick.current = secs;
    if (duel && hostNow < duel.startsAt) {
      countdownBeat(secs);
    } else if (secs <= 5 && secs > 0) sounds.tick();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, secs]);

  // Golpe final justo cuando empieza a correr el reloj
  const counting = !!duel && !duel.winner && hostNow < duel.startsAt;
  const running = !!duel && !duel.winner && !counting;
  const wasCounting = useRef(false);
  useEffect(() => {
    if (enabled && wasCounting.current && running) countdownGo();
    wasCounting.current = counting;
  }, [enabled, counting, running]);
}
