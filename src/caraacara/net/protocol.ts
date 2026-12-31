// Mensajes y estado compartido entre el host y los jugadores.
// El host es la única autoridad: los demás móviles solo envían acciones y pintan el estado que reciben.

/** clock: se responde en voz alta y el resto vota. quiz: cuatro opciones en pantalla. */
export type Variant = 'clock' | 'quiz';
/** knockout: eliminatoria. king: rey de la pista (el ganador se queda). */
export type Format = 'knockout' | 'king';

export interface RoomConfig {
  variant: Variant;
  format: Format;
  clockSec: number;
  /** Categorías elegidas: se juega una por duelo, en orden aleatorio, y se repiten si hay más duelos que categorías. */
  categoryIds: string[];
  /** En cada duelo, una categoría cualquiera entre todas (categoryIds se ignora). */
  randomCategories: boolean;
  /** Solo variante reloj: decide si la respuesta vale alguien que no está jugando el turno. */
  judge: boolean;
  /**
   * Juez fijo elegido por el host (no juega ningún duelo). Null: el juez rota en cada duelo o,
   * si solo hay dos jugadores, en cada acierto.
   */
  judgeId: string | null;
  /** Antes de cada duelo, esperar a que todos los móviles tengan sus imágenes. */
  syncPhotos: boolean;
}

export interface PlayerPublic {
  id: string;
  name: string;
  online: boolean;
  /** Entró con la partida empezada: mira y vota, pero no se le empareja hasta la siguiente. */
  spectator: boolean;
  /** Eliminado: ha perdido su duelo y no juega más (en los dos formatos). */
  out: boolean;
  wins: number;
  correct: number;
  /** Votos recibidos por sus respuestas (variante reloj). */
  good: number;
  bad: number;
  /** Su móvil tiene una versión de la app más antigua que la del host. */
  outdated: boolean;
}

export type VoteValue = 'good' | 'bad';

export interface AnswerRecord {
  seq: number;
  playerId: string;
  cardId: string;
  votes: Record<string, VoteValue>;
}

export interface LockInfo {
  /** Hora del host hasta la que el jugador activo no puede responder (su reloj sigue corriendo). */
  until: number;
  /** Carta pasada o fallada (se muestra su respuesta durante el bloqueo). */
  cardId: string;
  playerId: string;
  reason: 'pass' | 'wrong';
  picked?: string;
}

export interface DuelPublic {
  a: string;
  b: string;
  /** Milisegundos que le quedaban a cada uno la última vez que se paró su reloj. */
  remaining: Record<string, number>;
  /** A quién le corre (o le va a correr) el reloj. */
  active: string;
  /**
   * Quien arbitra ahora mismo: el único que puede dar por buena una respuesta o pasar. Si no hay nadie
   * fuera del duelo, es el rival de `active` y cambia con cada acierto. Null si se juega sin juez.
   */
  judge: string | null;
  /** Hora del host desde la que corre el reloj de `active`. Puede ser futura (cuenta atrás o respiro). */
  runningSince: number;
  startsAt: number;
  /** Categoría del duelo. */
  categoryId: string;
  cardId: string;
  /** Solo variante quiz: las cuatro respuestas, una correcta. */
  options: string[] | null;
  lock: LockInfo | null;
  answers: AnswerRecord[];
  lastPick: { playerId: string; answer: string; correct: boolean } | null;
  winner: string | null;
}

/** Imágenes de una categoría que ya tiene un móvil. */
export interface PhotoProgress {
  done: number;
  total: number;
  /** No le falta nada que el host le pueda enviar. */
  ready: boolean;
}

/** Espera previa a un duelo, mientras se envían sus imágenes. */
export interface SyncPublic {
  a: string;
  b: string;
  categoryId: string;
  players: ({ id: string } & PhotoProgress)[];
}

/** sync: enviando las imágenes del duelo que va a empezar (solo con config.syncPhotos). */
export type Phase = 'lobby' | 'sync' | 'duel' | 'duelOver' | 'final';

export interface RoomState {
  phase: Phase;
  config: RoomConfig;
  /** Categorías que pueden salir en la partida (con «Cualquiera», todas las que tiene el host). */
  poolIds: string[];
  /** Categorías con las que ya se ha jugado algún duelo en esta sala. */
  playedIds: string[];
  hostId: string;
  players: PlayerPublic[];
  duel: DuelPublic | null;
  sync: SyncPublic | null;
  duelNumber: number;
  /** Ronda de la eliminatoria (1, 2…). */
  round: number;
  /** Próximo emparejamiento conocido (para el «A continuación…»). */
  next: [string, string] | null;
  /** Categoría del próximo duelo que se juegue (null si no quedan). */
  nextCategoryId: string | null;
  /** Quién pasa de ronda sin jugar (número impar de jugadores). */
  bye: string | null;
  champion: string | null;
}

export type Action =
  | { type: 'correct' }
  | { type: 'pass' }
  | { type: 'pick'; answer: string }
  | { type: 'vote'; seq: number; value: VoteValue };

/**
 * Versión de estos mensajes. Súbela cuando un cambio impida jugar a un móvil actualizado con otro que no lo esté:
 * al unirse, se le dirá a cada uno quién tiene que actualizar.
 * Las apps anteriores al 31-12-2026 no la envían y se admiten igualmente.
 */
export const PROTOCOL = 1;

// «hello» y «version» no pueden cambiar de forma: es lo que entienden entre sí dos versiones incompatibles.
export type ClientMsg =
  | { t: 'hello'; id: string; name: string; p?: number; v?: string }
  | { t: 'ping'; c: number }
  | { t: 'act'; a: Action };

export type HostMsg =
  | { t: 'state'; s: RoomState; now: number; v?: string }
  /** En vez del estado, si el jugador no se entiende con este host. */
  | { t: 'version'; p: number }
  | { t: 'pong'; c: number; now: number }
  | { t: 'bye'; reason: string };

/** Trozo de un HostMsg en JSON demasiado largo para enviarlo de una vez. */
export interface PartMsg {
  t: 'part';
  i: number;
  /** Cuántas partes son. */
  n: number;
  d: string;
}

/** Lo que ocupa como máximo un mensaje entero. Las apps anteriores al 30-12-2026 no entienden las partes: solo se usan si no hay más remedio. */
export const MAX_MSG_BYTES = 16000;
/** Caracteres de cada parte: con lo que ocupan en UTF-8 y al escaparlos (hasta el triple), no llega a los 16 KB de PeerJS. */
export const PART_CHARS = 5000;

export const CLOCK_OPTIONS = [30, 45, 60, 75, 90];
export const DEFAULT_CLOCK = 45;
export const LOCK_MS = 3000;
export const COUNTDOWN_MS = 3500;
/** Pequeño respiro al cambiar de turno para que la red no le coma tiempo al jugador. */
export const TURN_LEAD_MS = 700;
/** Variante reloj: pausa tras un acierto (se ve la respuesta) antes de que corra el reloj del rival. */
export const CLOCK_TURN_PAUSE_MS = 2000;

/** Tiempo entre un acierto y el momento en que empieza a correr el reloj del rival. */
export function turnLeadFor(variant: Variant): number {
  return variant === 'clock' ? CLOCK_TURN_PAUSE_MS : TURN_LEAD_MS;
}

/** Jugadores conectados que hacen falta para que el juez sea alguien de fuera del duelo. Con menos, arbitra el rival. */
export const MIN_PLAYERS_FOR_OUTSIDE_JUDGE = 3;

/** El juez solo tiene sentido en la variante reloj. */
export function usesJudge(config: RoomConfig): boolean {
  return config.variant === 'clock' && config.judge;
}

/** Reloj común: milisegundos desde el inicio de la época, pero monotónico. */
export function clockNow(): number {
  return performance.timeOrigin + performance.now();
}

/** Tiempo que le queda a un jugador en un instante (en hora del host). */
export function remainingAt(d: DuelPublic, id: string, hostNow: number): number {
  const base = d.remaining[id] ?? 0;
  if (d.winner || d.active !== id) return base;
  return Math.max(0, base - Math.max(0, hostNow - d.runningSince));
}
