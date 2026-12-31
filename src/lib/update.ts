import { useEffect, useSyncExternalStore } from 'react';

/** Versión de la app: fecha y hora (UTC) en que se compiló. Al comparar los textos, la más nueva es la mayor. */
export const APP_VERSION = __APP_VERSION__;

/** ask: hay algo que se perdería al recargar, así que solo se avisa. hide: en mitad de una partida, ni eso. */
type Hold = { mode: 'ask' | 'hide'; warning?: string };

const MIN_CHECK_MS = 20_000;
const TRIED_KEY = 'app:version-tried';
const GAME_KEY = 'app:game';

let available: string | null = null;
let lastCheck = -Infinity;
let holds: Hold[] = [];
let snapshot: { show: boolean; warning?: string } = { show: false };
const listeners = new Set<() => void>();

function refresh() {
  snapshot = {
    show: available !== null && !holds.some((h) => h.mode === 'hide'),
    warning: holds.find((h) => h.warning)?.warning,
  };
  listeners.forEach((fn) => fn());
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/** Aviso de versión nueva que hay que mostrar ahora mismo. */
export const useUpdateNotice = () => useSyncExternalStore(subscribe, () => snapshot);

/** Mientras `mode` no sea null, la app no se recarga sola. */
export function useHoldUpdate(mode: Hold['mode'] | null, warning?: string) {
  useEffect(() => {
    if (!mode) return;
    const hold: Hold = { mode, warning };
    holds = [...holds, hold];
    refresh();
    return () => {
      holds = holds.filter((h) => h !== hold);
      refresh();
    };
  }, [mode, warning]);
}

const session = {
  get: (key: string) => {
    try {
      return sessionStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set: (key: string, value: string | null) => {
    try {
      if (value === null) sessionStorage.removeItem(key);
      else sessionStorage.setItem(key, value);
      return true;
    } catch {
      return false; // modo privado
    }
  },
};

const isTyping = () => document.activeElement?.matches('input, textarea') ?? false;

/** Recarga la app con la versión nueva. */
export async function applyUpdate(): Promise<void> {
  // GitHub Pages deja guardar la página 10 minutos: la pedimos de nuevo para no recargar la misma.
  await fetch(location.pathname + location.search, { cache: 'reload' }).catch(() => {});
  location.reload();
}

/**
 * Mira si hay una versión publicada más nueva. Si no hay nada que perder, se recarga sola (una vez por versión:
 * si aun así sigue la antigua, solo avisa, para no entrar en bucle). Sin conexión no hace nada.
 */
export async function checkForUpdate(): Promise<void> {
  if (!import.meta.env.PROD || performance.now() - lastCheck < MIN_CHECK_MS) return;
  lastCheck = performance.now();
  try {
    const res = await fetch('./version.json', { cache: 'no-store' });
    const { version } = (await res.json()) as { version?: unknown };
    if (typeof version !== 'string' || version <= APP_VERSION) return;
    available = version;
  } catch {
    return;
  }
  const tried = session.get(TRIED_KEY) === available;
  if (!holds.length && !isTyping() && !tried && session.set(TRIED_KEY, available)) await applyUpdate();
  else refresh();
}

// ---------- Volver al mismo juego después de recargar ----------

export const rememberGame = (game: string) => void session.set(GAME_KEY, game);
export const rememberedGame = () => session.get(GAME_KEY);
