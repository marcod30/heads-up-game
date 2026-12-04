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
  categoryIds: string[];
}

export interface PlayerPublic {
  id: string;
  name: string;
  online: boolean;
  /** Entró con la partida empezada: mira y vota, pero no se le empareja hasta la siguiente. */
  spectator: boolean;
  /** Eliminado (eliminatoria). */
  out: boolean;
  wins: number;
  correct: number;
  /** Votos recibidos por sus respuestas (variante reloj). */
  good: number;
  bad: number;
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
  /** Hora del host desde la que corre el reloj de `active`. Puede ser futura (cuenta atrás o respiro). */
  runningSince: number;
  startsAt: number;
  cardId: string;
  /** Solo variante quiz: las cuatro respuestas, una correcta. */
  options: string[] | null;
  lock: LockInfo | null;
  answers: AnswerRecord[];
  lastPick: { playerId: string; answer: string; correct: boolean } | null;
  winner: string | null;
}

export type Phase = 'lobby' | 'duel' | 'duelOver' | 'final';

export interface RoomState {
  phase: Phase;
  config: RoomConfig;
  hostId: string;
  players: PlayerPublic[];
  duel: DuelPublic | null;
  duelNumber: number;
  /** Ronda de la eliminatoria (1, 2…). */
  round: number;
  /** Próximo emparejamiento conocido (para el «A continuación…»). */
  next: [string, string] | null;
  /** Quién pasa de ronda sin jugar (número impar de jugadores). */
  bye: string | null;
  champion: string | null;
}

export type Action =
  | { type: 'correct' }
  | { type: 'pass' }
  | { type: 'pick'; answer: string }
  | { type: 'vote'; seq: number; value: VoteValue };

export type ClientMsg =
  | { t: 'hello'; id: string; name: string }
  | { t: 'ping'; c: number }
  | { t: 'act'; a: Action };

export type HostMsg =
  | { t: 'state'; s: RoomState; now: number }
  | { t: 'pong'; c: number; now: number }
  | { t: 'bye'; reason: string };

export const CLOCK_OPTIONS = [30, 45, 60, 75, 90];
export const DEFAULT_CLOCK = 45;
export const LOCK_MS = 3000;
export const COUNTDOWN_MS = 3500;
/** Pequeño respiro al cambiar de turno para que la red no le coma tiempo al jugador. */
export const TURN_LEAD_MS = 700;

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
