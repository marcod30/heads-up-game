import { allCategories, categoryOfCard, findCard, findCategories } from './data';
import type { ImageCategory, Level } from './types';
import {
  clockNow,
  COUNTDOWN_MS,
  LOCK_MS,
  MIN_PLAYERS_FOR_OUTSIDE_JUDGE,
  remainingAt,
  turnLeadFor,
  usesJudge,
  type Action,
  type AnswerRecord,
  type PhotoProgress,
  type RoomConfig,
  type RoomState,
  type SyncPublic,
} from './net/protocol';

/** Cada cuánto se actualiza, como mucho, el progreso del envío de imágenes. */
const SYNC_UPDATE_MS = 200;

function shuffle<T>(items: readonly T[], rand: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Lógica completa de una partida de Cara a Cara: jugadores, emparejamientos, relojes y votos.
 * No sabe nada de la red ni de React: la usa tal cual el modo de un solo móvil y el host del modo en red.
 */
export class RoomEngine {
  private s: RoomState;
  private version = 0;
  private snap: { version: number; state: RoomState } | null = null;
  private listeners = new Set<() => void>();

  // Cartas del duelo en juego: de fácil a difícil (ver buildDeck).
  private deck: string[] = [];
  private deckPos = 0;
  private duelCategory: ImageCategory | null = null;
  // Una categoría por duelo: cola barajada que se rellena al vaciarse.
  private categoryQueue: string[] = [];
  private lastCategory: string | null = null;
  // Cartas que ya han salido en la partida, por categoría (al repetir categoría salen antes las nuevas).
  private seen = new Map<string, Set<string>>();
  private seq = 0;
  private allAnswers: AnswerRecord[] = [];
  // Eliminatoria
  private pairs: [string, string][] = [];
  private advancing: string[] = [];
  // Rey de la pista
  private king: string | null = null;
  private challengers: string[] = [];
  // Juez: cuántos duelos ha arbitrado cada uno (para repartir el papel)
  private judged = new Map<string, number>();
  /** ¿Tienen ya todos los móviles la imagen de esta carta? En red lo decide el transporte del host. */
  isCardReady: (cardId: string) => boolean = () => true;
  /** Imágenes de una categoría que ya tiene el móvil de un jugador. En red lo mide el transporte del host. */
  photoProgress: (playerId: string, categoryId: string) => PhotoProgress = () => ({ done: 0, total: 0, ready: true });
  private syncCheckedAt = 0;

  constructor(
    host: { id: string; name: string },
    config: RoomConfig,
    private now: () => number = clockNow,
    private rand: () => number = Math.random,
  ) {
    this.s = {
      phase: 'lobby',
      config: { ...config },
      poolIds: [],
      playedIds: [],
      hostId: host.id,
      players: [],
      duel: null,
      sync: null,
      duelNumber: 0,
      round: 0,
      next: null,
      nextCategoryId: null,
      bye: null,
      champion: null,
    };
    this.s.poolIds = this.categoryPool();
    this.addPlayer(host.id, host.name);
  }

  // ---------- Suscripción ----------

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };

  /** Copia inmutable del estado (la misma mientras no cambie nada). */
  getSnapshot = (): RoomState => {
    if (!this.snap || this.snap.version !== this.version) {
      this.snap = { version: this.version, state: JSON.parse(JSON.stringify(this.s)) as RoomState };
    }
    return this.snap.state;
  };

  private emit() {
    this.version++;
    this.listeners.forEach((fn) => fn());
  }

  private player(id: string) {
    return this.s.players.find((p) => p.id === id);
  }

  // ---------- Jugadores y configuración ----------

  addPlayer(id: string, name: string, outdated = false) {
    const clean = name.trim().slice(0, 20) || 'Jugador';
    const existing = this.player(id);
    if (existing) {
      existing.name = clean;
      existing.online = true;
      existing.outdated = outdated;
    } else {
      this.s.players.push({
        id,
        name: clean,
        online: true,
        spectator: this.s.phase !== 'lobby',
        out: false,
        wins: 0,
        correct: 0,
        good: 0,
        bad: 0,
        outdated,
      });
    }
    this.ensureJudge();
    this.emit();
  }

  /** Jugadores conectados ahora mismo. */
  private onlineIds() {
    return this.s.players.filter((p) => p.online).map((p) => p.id);
  }

  /** En la sala de espera, el juez fijo deja de serlo si se va o si ya no hay jugadores suficientes. */
  private sanitizeJudge() {
    const id = this.s.config.judgeId;
    if (!id) return;
    const online = this.onlineIds();
    if (!online.includes(id) || online.length < MIN_PLAYERS_FOR_OUTSIDE_JUDGE) this.s.config.judgeId = null;
  }

  setOnline(id: string, online: boolean) {
    const p = this.player(id);
    if (!p || p.online === online) return;
    if (!online && this.s.phase === 'lobby' && id !== this.s.hostId) {
      // En la sala de espera, quien se va desaparece de la lista.
      this.s.players = this.s.players.filter((x) => x.id !== id);
    } else {
      p.online = online;
    }
    if (this.s.phase === 'lobby') this.sanitizeJudge();
    this.ensureJudge();
    this.emit();
  }

  setConfig(patch: Partial<RoomConfig>) {
    if (this.s.phase !== 'lobby') return;
    this.s.config = { ...this.s.config, ...patch };
    this.s.poolIds = this.categoryPool();
    this.sanitizeJudge();
    this.emit();
  }

  private contenders() {
    const fixedJudge = usesJudge(this.s.config) ? this.s.config.judgeId : null;
    return this.s.players.filter((p) => p.online && !p.spectator && p.id !== fixedJudge).map((p) => p.id);
  }

  canStart(): boolean {
    return this.contenders().length >= 2 && this.categoryPool().length > 0;
  }

  // ---------- Categorías y mazo ----------

  /** Categorías entre las que se reparte la partida. */
  private categoryPool(): string[] {
    const c = this.s.config;
    return (c.randomCategories ? allCategories() : findCategories(c.categoryIds)).map((x) => x.id);
  }

  /** Cuando se acaba la cola se vuelve a barajar, sin repetir seguida la última categoría jugada. */
  private fillCategoryQueue() {
    if (this.categoryQueue.length) return;
    const q = shuffle(this.categoryPool(), this.rand);
    if (q.length > 1 && q[0] === this.lastCategory) [q[0], q[q.length - 1]] = [q[q.length - 1], q[0]];
    this.categoryQueue = q;
  }

  private takeCategory(): ImageCategory {
    this.fillCategoryQueue();
    const id = this.categoryQueue.shift()!;
    this.lastCategory = id;
    return findCategories([id])[0];
  }

  private peekCategory(): string | null {
    this.fillCategoryQueue();
    return this.categoryQueue[0] ?? null;
  }

  private seenIn(categoryId: string): Set<string> {
    let set = this.seen.get(categoryId);
    if (!set) this.seen.set(categoryId, (set = new Set()));
    return set;
  }

  /**
   * Mazo del duelo: primero las fáciles, luego las medias y al final las difíciles, barajadas dentro de cada nivel.
   * Si la categoría ya se jugó en otro duelo, dentro de cada nivel van antes las cartas que aún no han salido.
   */
  private buildDeck(category: ImageCategory) {
    const seen = this.seenIn(category.id);
    this.deck = ([1, 2, 3] as Level[]).flatMap((level) => {
      const ids = category.cards.filter((c) => c.level === level).map((c) => c.id);
      const fresh = ids.filter((id) => !seen.has(id));
      const repeated = ids.filter((id) => seen.has(id));
      return [...shuffle(fresh, this.rand), ...shuffle(repeated, this.rand)];
    });
    this.deckPos = 0;
  }

  /**
   * Siguiente carta del duelo. Si se acaba el mazo, se baraja la categoría entera (sin repetir la última carta).
   * Si a algún móvil aún no le ha llegado la imagen, se adelanta la primera carta que sí tengan todos.
   */
  private draw(): string {
    const category = this.duelCategory!;
    if (this.deckPos >= this.deck.length) {
      const last = this.deck[this.deck.length - 1];
      const ids = shuffle(category.cards.map((c) => c.id), this.rand);
      if (ids.length > 1 && ids[0] === last) [ids[0], ids[ids.length - 1]] = [ids[ids.length - 1], ids[0]];
      this.deck = ids;
      this.deckPos = 0;
    }
    const current = this.s.duel?.cardId;
    const ready = this.deck.findIndex((x, i) => i >= this.deckPos && x !== current && this.isCardReady(x));
    if (ready > this.deckPos) this.deck.splice(this.deckPos, 0, ...this.deck.splice(ready, 1));
    const id = this.deck[this.deckPos++];
    this.seenIn(category.id).add(id);
    return id;
  }

  /** Cartas por orden de salida: las que quedan del duelo en juego y las del siguiente, de fácil a difícil. */
  upcomingCardIds(): string[] {
    const current = this.s.phase === 'duel' || this.s.phase === 'sync' ? this.deck.slice(Math.max(0, this.deckPos - 1)) : [];
    const next = this.s.nextCategoryId ? findCategories([this.s.nextCategoryId])[0].cards : [];
    return [...current, ...[...next].sort((a, b) => a.level - b.level).map((c) => c.id)];
  }

  /** Próximo emparejamiento y su categoría (para el «A continuación…»). */
  private updateNext() {
    this.s.next = this.peekNext();
    this.s.nextCategoryId = this.peekCategory();
  }

  // ---------- Partida ----------

  start() {
    if (this.s.phase !== 'lobby' && this.s.phase !== 'final') return;
    this.sanitizeJudge();
    // El juez fijo no juega: queda como espectador durante toda la partida.
    const fixedJudge = usesJudge(this.s.config) ? this.s.config.judgeId : null;
    for (const p of this.s.players) {
      Object.assign(p, {
        spectator: !p.online || p.id === fixedJudge,
        out: false,
        wins: 0,
        correct: 0,
        good: 0,
        bad: 0,
      });
    }
    if (!this.canStart()) return;
    const ids = this.contenders();
    this.categoryQueue = [];
    this.lastCategory = null;
    this.seen.clear();
    this.allAnswers = [];
    this.judged.clear();
    this.s.duelNumber = 0;
    this.s.round = 0;
    this.s.champion = null;
    this.s.bye = null;
    if (this.s.config.format === 'knockout') {
      this.advancing = [];
      this.makeRound(ids);
    } else {
      const order = shuffle(ids, this.rand);
      this.king = order[0];
      this.challengers = order.slice(1);
    }
    this.startNextDuel();
  }

  /** El host pasa al siguiente duelo desde la pantalla de resultado. */
  next() {
    if (this.s.phase !== 'duelOver') return;
    this.startNextDuel();
  }

  backToLobby() {
    this.s.phase = 'lobby';
    this.s.duel = null;
    this.s.sync = null;
    this.s.next = null;
    this.s.nextCategoryId = null;
    this.s.bye = null;
    this.s.champion = null;
    this.s.players = this.s.players.filter((p) => p.online || p.id === this.s.hostId);
    for (const p of this.s.players) Object.assign(p, { spectator: false, out: false });
    this.sanitizeJudge();
    this.emit();
  }

  private makeRound(ids: string[]) {
    const order = shuffle(ids, this.rand);
    this.s.round++;
    this.pairs = [];
    this.s.bye = null;
    for (let i = 0; i + 1 < order.length; i += 2) this.pairs.push([order[i], order[i + 1]]);
    if (order.length % 2 === 1) {
      this.s.bye = order[order.length - 1];
      this.advancing.push(this.s.bye);
    }
  }

  /** Siguiente pareja, o null si la partida ha terminado. */
  private takePair(): [string, string] | null {
    if (this.s.config.format === 'knockout') {
      if (!this.pairs.length) {
        if (this.advancing.length <= 1) return null;
        const ids = this.advancing;
        this.advancing = [];
        this.makeRound(ids);
      }
      return this.pairs.shift() ?? null;
    }
    const challenger = this.challengers.shift();
    return this.king && challenger ? [this.king, challenger] : null;
  }

  private peekNext(): [string, string] | null {
    if (this.s.config.format === 'knockout') return this.pairs[0] ?? null;
    return this.king && this.challengers[0] ? [this.king, this.challengers[0]] : null;
  }

  private startNextDuel() {
    for (;;) {
      const pair = this.takePair();
      if (!pair) return this.finish();
      const [a, b] = pair;
      const aOn = this.player(a)?.online ?? false;
      const bOn = this.player(b)?.online ?? false;
      if (aOn && bOn) return this.openDuel(a, b);
      // Alguien se ha ido: gana el otro sin jugar.
      this.recordResult(aOn || !bOn ? a : b, aOn || !bOn ? b : a);
    }
  }

  /** Elige la categoría y el mazo; si hay que sincronizar imágenes, el duelo espera a que las tengan todos. */
  private openDuel(a: string, b: string) {
    const category = this.takeCategory();
    this.duelCategory = category;
    this.buildDeck(category);
    this.updateNext();
    if (this.s.config.syncPhotos) {
      const sync = { a, b, categoryId: category.id, players: this.measureSync(a, b, category.id) };
      if (sync.players.some((p) => !p.ready)) {
        this.s.sync = sync;
        this.s.phase = 'sync';
        this.syncCheckedAt = this.now();
        this.emit();
        return;
      }
    }
    this.beginDuel(a, b);
  }

  /** Cuentan todos los conectados y los dos del duelo: si a uno se le corta la conexión, se le espera. */
  private measureSync(a: string, b: string, categoryId: string): SyncPublic['players'] {
    return this.s.players
      .filter((p) => p.online || p.id === a || p.id === b)
      .map((p) => {
        const progress = this.photoProgress(p.id, categoryId);
        return { id: p.id, ...progress, ready: progress.ready && p.online };
      });
  }

  private updateSync() {
    const sync = this.s.sync!;
    const t = this.now();
    if (t - this.syncCheckedAt < SYNC_UPDATE_MS) return;
    this.syncCheckedAt = t;
    const players = this.measureSync(sync.a, sync.b, sync.categoryId);
    if (players.every((p) => p.ready)) return this.endSync();
    if (JSON.stringify(players) === JSON.stringify(sync.players)) return;
    sync.players = players;
    this.emit();
  }

  /** Empieza el duelo que esperaba a las imágenes. El host también puede llamarla para no esperar más. */
  endSync() {
    const sync = this.s.sync;
    if (this.s.phase !== 'sync' || !sync) return;
    this.s.sync = null;
    const { a, b } = sync;
    const aOn = this.player(a)?.online ?? false;
    const bOn = this.player(b)?.online ?? false;
    if (aOn && bOn) return this.beginDuel(a, b);
    this.recordResult(aOn || !bOn ? a : b, aOn || !bOn ? b : a);
    this.startNextDuel();
  }

  private beginDuel(a: string, b: string) {
    const t = this.now();
    const ms = this.s.config.clockSec * 1000;
    const startsAt = t + COUNTDOWN_MS;
    // En rey de la pista empieza el retador; en eliminatoria, al azar.
    const first = this.s.config.format === 'king' ? b : this.rand() < 0.5 ? a : b;
    const cardId = this.draw();
    this.s.duel = {
      a,
      b,
      remaining: { [a]: ms, [b]: ms },
      active: first,
      judge: null,
      runningSince: startsAt,
      startsAt,
      categoryId: this.duelCategory!.id,
      cardId,
      options: this.optionsFor(cardId),
      lock: null,
      answers: [],
      lastPick: null,
      winner: null,
    };
    this.s.duelNumber++;
    this.s.playedIds = [...new Set([...this.s.playedIds, this.duelCategory!.id])];
    this.s.phase = 'duel';
    this.ensureJudge();
    this.emit();
  }

  /**
   * Con juez: el juez fijo arbitra siempre que esté conectado. Si no hay juez fijo (o se ha desconectado)
   * y el duelo no tiene juez, se reparte el papel entre quienes no juegan el duelo, empezando por quien
   * menos ha arbitrado. Si no hay nadie más (partidas de dos), arbitra el rival de quien tiene el turno: hay que
   * llamarla en cada cambio de turno para que se vayan alternando. Si el rival se ha desconectado, no hay juez
   * y quien juega marca sus aciertos.
   */
  private ensureJudge() {
    const d = this.s.duel;
    if (this.s.phase !== 'duel' || !d || d.winner || !usesJudge(this.s.config)) return;
    const fixed = this.s.config.judgeId;
    if (fixed && fixed !== d.a && fixed !== d.b && this.player(fixed)?.online) {
      d.judge = fixed;
      return;
    }
    if (d.judge && d.judge !== d.a && d.judge !== d.b && this.player(d.judge)?.online) return;
    const candidates = this.s.players.filter((p) => p.online && p.id !== d.a && p.id !== d.b).map((p) => p.id);
    if (!candidates.length) {
      const rival = d.active === d.a ? d.b : d.a;
      d.judge = this.player(rival)?.online ? rival : null;
      return;
    }
    const fewest = Math.min(...candidates.map((id) => this.judged.get(id) ?? 0));
    const pool = candidates.filter((id) => (this.judged.get(id) ?? 0) === fewest);
    const judge = pool[Math.floor(this.rand() * pool.length)];
    this.judged.set(judge, fewest + 1);
    d.judge = judge;
  }

  private finish() {
    this.s.phase = 'final';
    this.s.next = null;
    this.s.nextCategoryId = null;
    if (this.s.config.format === 'knockout') {
      this.s.champion = this.advancing[0] ?? this.s.duel?.winner ?? null;
    } else {
      // Gana quien más duelos haya ganado; en caso de empate, el último rey.
      const best = Math.max(...this.s.players.map((p) => p.wins));
      const top = this.s.players.filter((p) => p.wins === best).map((p) => p.id);
      this.s.champion = this.king && top.includes(this.king) ? this.king : (top[0] ?? null);
    }
    this.emit();
  }

  private recordResult(winner: string, loser: string) {
    const w = this.player(winner);
    if (w) w.wins++;
    const l = this.player(loser);
    if (l) l.out = true;
    if (this.s.config.format === 'knockout') this.advancing.push(winner);
    else this.king = winner;
  }

  private optionsFor(cardId: string): string[] | null {
    if (this.s.config.variant !== 'quiz') return null;
    const card = findCard(cardId);
    if (!card) return null;
    const sameCategory = categoryOfCard(cardId)?.cards.map((c) => c.answer) ?? [];
    const pool = [...new Set(sameCategory.filter((a) => a !== card.answer))];
    if (pool.length < 3) {
      const all = allCategories().flatMap((c) => c.cards.map((x) => x.answer));
      for (const a of shuffle(all, this.rand)) if (a !== card.answer && !pool.includes(a)) pool.push(a);
    }
    return shuffle([card.answer, ...shuffle(pool, this.rand).slice(0, 3)], this.rand);
  }

  // ---------- Acciones de los jugadores ----------

  handle(playerId: string, action: Action) {
    const d = this.s.duel;
    if (!d) return;
    if (action.type === 'vote') return this.vote(playerId, action.seq, action.value);
    if (this.s.phase !== 'duel' || d.winner) return;
    const t = this.now();
    // Con juez, solo él marca aciertos y pases (en nombre del jugador activo).
    const controller = d.judge ?? d.active;
    if (playerId !== controller || t < d.runningSince) return;
    if (d.lock && t < d.lock.until) return;
    const active = d.active;
    if (remainingAt(d, active, t) <= 0) return this.tick();

    if (action.type === 'correct' && this.s.config.variant === 'clock') {
      const rec: AnswerRecord = { seq: ++this.seq, playerId: active, cardId: d.cardId, votes: {} };
      d.answers.push(rec);
      this.allAnswers.push(rec);
      this.player(active)!.correct++;
      return this.switchTurn(t);
    }
    if (action.type === 'pick' && this.s.config.variant === 'quiz') {
      const ok = findCard(d.cardId)?.answer === action.answer;
      d.lastPick = { playerId: active, answer: action.answer, correct: ok };
      if (ok) {
        this.player(active)!.correct++;
        return this.switchTurn(t);
      }
      return this.lockOut(t, 'wrong', action.answer);
    }
    if (action.type === 'pass') return this.lockOut(t, 'pass');
  }

  private switchTurn(t: number) {
    const d = this.s.duel!;
    d.remaining[d.active] = remainingAt(d, d.active, t);
    d.active = d.active === d.a ? d.b : d.a;
    d.runningSince = t + turnLeadFor(this.s.config.variant);
    d.cardId = this.draw();
    d.options = this.optionsFor(d.cardId);
    d.lock = null;
    this.ensureJudge();
    this.emit();
  }

  /** Pasar o fallar: 3 s sin poder responder (el reloj sigue) y después la siguiente imagen. */
  private lockOut(t: number, reason: 'pass' | 'wrong', picked?: string) {
    const d = this.s.duel!;
    d.lock = { until: t + LOCK_MS, cardId: d.cardId, playerId: d.active, reason, picked };
    d.cardId = this.draw();
    d.options = this.optionsFor(d.cardId);
    this.emit();
  }

  private vote(voterId: string, seq: number, value: 'good' | 'bad') {
    const d = this.s.duel!;
    // Votan los espectadores; ni los del duelo ni el juez (que ya decide con sus botones).
    if (this.s.config.variant !== 'clock' || voterId === d.a || voterId === d.b || voterId === d.judge) return;
    const rec = d.answers.find((r) => r.seq === seq);
    if (!rec || rec.votes[voterId] === value) return;
    rec.votes[voterId] = value;
    for (const p of this.s.players) {
      p.good = 0;
      p.bad = 0;
    }
    for (const r of this.allAnswers) {
      const p = this.player(r.playerId);
      if (!p) continue;
      for (const v of Object.values(r.votes)) v === 'good' ? p.good++ : p.bad++;
    }
    this.emit();
  }

  /** Llamar a menudo (unas 10 veces por segundo): fin de bloqueos y relojes a cero. */
  tick() {
    if (this.s.phase === 'sync') return this.updateSync();
    const d = this.s.duel;
    if (this.s.phase !== 'duel' || !d || d.winner) return;
    const t = this.now();
    if (remainingAt(d, d.active, t) <= 0) {
      d.remaining[d.active] = 0;
      d.lock = null;
      const winner = d.active === d.a ? d.b : d.a;
      d.winner = winner;
      this.recordResult(winner, d.active);
      this.s.phase = 'duelOver';
      this.updateNext();
      this.emit();
      return;
    }
    if (d.lock && t >= d.lock.until) {
      d.lock = null;
      this.emit();
    }
  }
}
