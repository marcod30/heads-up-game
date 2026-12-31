import { Peer, type DataConnection } from 'peerjs';
import { APP_VERSION } from '../../lib/update';
import { cleanCategories } from '../customCategories';
import { addRoomCategories, findCard, findCategories, isKnownPhoto, photoIdOf, photoIdsOf } from '../data';
import type { RoomEngine } from '../engine';
import { hasPhoto, readPhoto, receivePhoto } from '../media';
import {
  clockNow,
  MAX_MSG_BYTES,
  PART_CHARS,
  PROTOCOL,
  type Action,
  type ClientMsg,
  type HostMsg,
  type PartMsg,
  type PhotoProgress,
  type RoomState,
} from './protocol';
import { openPhotoChannel, PhotoReceiver, PhotoSender, type PhotoReport, type PhotoSource } from './photoChannel';
import { hostPeerId, newRoomCode } from './roomLink';

// Conexión entre móviles con WebRTC (PeerJS). El servidor público de PeerJS solo se usa para que los
// móviles se encuentren; después los mensajes van directos de un móvil a otro por la red local.

export type NetStatus = 'connecting' | 'open' | 'reconnecting' | 'notfound' | 'ended' | 'error';
/**
 * Hasta dónde llegó el último intento fallido. server: no responde el servidor que pone en contacto a los móviles.
 * host: el móvil del host no contesta. direct: ha contestado, pero los dos móviles no llegan a hablarse por la red local.
 * oldApp y oldHost: hablan, pero la app de este móvil o la del host es demasiado antigua para entenderse.
 */
export type NetFailure = 'server' | 'host' | 'direct' | 'oldApp' | 'oldHost';

const errType = (err: unknown) => (err as { type?: string } | null)?.type ?? '';
const HEARTBEAT_MS = 3000;
const STALE_MS = 9000;
/** Lo que se espera a cada paso (servidor, host) antes de dar el intento por fallido: PeerJS no siempre avisa. */
const ATTEMPT_MS = 12000;
const RETRY_MS = 2000;
/** Intentos seguidos sin éxito antes de mostrar el error, al unirse y al volver a una partida empezada. */
const MAX_JOIN_ATTEMPTS = 3;
const MAX_RECONNECT_ATTEMPTS = 25;

const photoIdOfCard = (cardId: string) => {
  const card = findCard(cardId);
  return card && photoIdOf(card);
};

/** Host: guarda el estado de la partida y lo reparte a todos. */
export class HostTransport {
  code = '';
  private peer: Peer | null = null;
  private conns = new Map<DataConnection, string | null>();
  private senders = new Map<DataConnection, PhotoSender>();
  private unsubscribe: (() => void) | null = null;
  private heartbeat: ReturnType<typeof setInterval> | null = null;
  private openTimer: ReturnType<typeof setTimeout> | undefined;
  private closed = false;
  private opened = false;

  constructor(
    private engine: RoomEngine,
    private onStatus: (status: NetStatus, code: string) => void,
    /** Fotos que le faltan al móvil que va más atrasado. */
    private onPendingPhotos: (pending: number) => void,
  ) {
    engine.isCardReady = (cardId) => {
      const photo = photoIdOfCard(cardId);
      return !photo || ![...this.senders.values()].some((s) => s.isMissing(photo));
    };
    engine.photoProgress = (playerId, categoryId) => this.photoProgress(playerId, categoryId);
  }

  /** Categorías cuyas fotos ya ha preparado el propio host. */
  private ownCats: string[] = [];

  photosPrepared(cats: string[]) {
    this.ownCats = cats;
  }

  private photoProgress(playerId: string, categoryId: string): PhotoProgress {
    const ids = photoIdsOf(categoryId);
    if (!ids.length) return { done: 0, total: 0, ready: true };
    if (playerId === this.engine.getSnapshot().hostId) {
      return { done: ids.filter(hasPhoto).length, total: ids.length, ready: this.ownCats.includes(categoryId) };
    }
    for (const [conn, sender] of this.senders) {
      if (this.conns.get(conn) === playerId) return sender.progress(categoryId, ids);
    }
    return { done: 0, total: ids.length, ready: false };
  }

  private photos: PhotoSource = {
    isKnown: isKnownPhoto,
    load: readPhoto,
    categories: (ids) => findCategories(ids).filter((c) => c.custom),
    upcoming: () =>
      this.engine
        .upcomingCardIds()
        .map(photoIdOfCard)
        .filter((id) => id !== undefined),
  };

  private reportPhotos = () => {
    this.onPendingPhotos(Math.max(0, ...[...this.senders.values()].map((s) => s.pending)));
  };

  start(attempt = 0) {
    if (this.closed) return;
    this.peer?.destroy();
    this.opened = false;
    this.code = newRoomCode();
    this.onStatus('connecting', this.code);
    const peer = new Peer(hostPeerId(this.code), { debug: 0 });
    this.peer = peer;
    clearTimeout(this.openTimer);
    this.openTimer = setTimeout(() => !this.closed && !this.opened && this.onStatus('error', this.code), ATTEMPT_MS);

    peer.on('open', () => {
      if (this.closed || peer !== this.peer) return;
      clearTimeout(this.openTimer);
      this.opened = true;
      this.onStatus('open', this.code);
    });
    peer.on('connection', (conn) => {
      if (this.closed) conn.close();
      else this.accept(conn);
    });
    // Si se pierde el servidor de señalización, las conexiones ya hechas siguen funcionando;
    // solo hace falta para que entren jugadores nuevos.
    peer.on('disconnected', () => {
      if (!this.closed) setTimeout(() => !this.closed && !peer.destroyed && peer.reconnect(), 1500);
    });
    peer.on('error', (err) => {
      if (this.closed) return;
      if (errType(err) === 'unavailable-id' && attempt < 5) {
        peer.destroy();
        this.start(attempt + 1);
        return;
      }
      if (!this.opened) this.onStatus('error', this.code);
    });

    if (!this.unsubscribe) {
      this.unsubscribe = this.engine.subscribe(() => this.broadcast());
      window.addEventListener('pagehide', this.onPageHide);
    }
    if (!this.heartbeat) this.heartbeat = setInterval(() => this.broadcast(), HEARTBEAT_MS);
  }

  private accept(conn: DataConnection) {
    this.conns.set(conn, null);
    // Aquí mismo, antes de que se complete la conexión: si no, se perdería la primera petición del jugador.
    const pc = conn.peerConnection;
    if (pc) {
      this.senders.set(conn, new PhotoSender(openPhotoChannel(pc), this.photos, this.reportPhotos));
      // PeerJS solo mira iceConnectionState, que a veces se queda en «disconnected» aunque ya no haya nada que hacer.
      pc.addEventListener('connectionstatechange', () => {
        if (pc.connectionState !== 'failed') return;
        this.drop(conn);
        conn.close();
      });
    }
    conn.on('data', (raw) => this.onData(conn, raw as ClientMsg));
    conn.on('close', () => this.drop(conn));
    // Con la conexión abierta, un error suelto no la corta; si la corta, llega también «close».
    conn.on('error', () => !conn.open && this.drop(conn));
  }

  private onData(conn: DataConnection, msg: ClientMsg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.t === 'hello' && typeof msg.id === 'string' && msg.id.length < 40) {
      // Si el mismo jugador vuelve con una conexión nueva, la vieja sobra.
      for (const [other, id] of this.conns) {
        if (other !== conn && id === msg.id) {
          this.conns.set(other, null);
          other.close();
        }
      }
      if (msg.p !== undefined && msg.p !== PROTOCOL) {
        this.sendTo(conn, { t: 'version', p: PROTOCOL });
        return;
      }
      this.conns.set(conn, msg.id);
      this.engine.addPlayer(msg.id, String(msg.name ?? ''), !msg.v || msg.v < APP_VERSION);
      this.sendTo(conn, this.stateMsg());
    } else if (msg.t === 'ping' && typeof msg.c === 'number') {
      this.sendTo(conn, { t: 'pong', c: msg.c, now: clockNow() });
    } else if (msg.t === 'act') {
      const id = this.conns.get(conn);
      if (id && msg.a && typeof msg.a === 'object') this.engine.handle(id, msg.a);
    }
  }

  private drop(conn: DataConnection) {
    this.senders.get(conn)?.close();
    if (this.senders.delete(conn)) this.reportPhotos();
    const id = this.conns.get(conn);
    if (!this.conns.delete(conn) || !id) return;
    if (![...this.conns.values()].includes(id)) this.engine.setOnline(id, false);
  }

  private sendTo(conn: DataConnection, msg: HostMsg) {
    try {
      if (!conn.open) return;
      const json = JSON.stringify(msg);
      if (new TextEncoder().encode(json).length <= MAX_MSG_BYTES) return void conn.send(msg);
      // PeerJS no envía los mensajes de más de 16 KB: van en partes, que llegan en orden.
      const n = Math.ceil(json.length / PART_CHARS);
      for (let i = 0; i < n; i++) {
        const part: PartMsg = { t: 'part', i, n, d: json.slice(i * PART_CHARS, (i + 1) * PART_CHARS) };
        void conn.send(part);
      }
    } catch {
      /* conexión cerrándose */
    }
  }

  private stateMsg(): HostMsg {
    return { t: 'state', s: this.engine.getSnapshot(), now: clockNow(), v: APP_VERSION };
  }

  private broadcast() {
    const msg = this.stateMsg();
    for (const [conn, id] of this.conns) if (id) this.sendTo(conn, msg);
  }

  // Si el host cierra la pestaña o recarga, avisamos a los demás (en lo posible).
  private onPageHide = () => this.close();

  close() {
    if (this.closed) return;
    window.removeEventListener('pagehide', this.onPageHide);
    for (const conn of this.conns.keys()) this.sendTo(conn, { t: 'bye', reason: 'El host ha cerrado la sala.' });
    this.closed = true;
    this.unsubscribe?.();
    clearTimeout(this.openTimer);
    if (this.heartbeat) clearInterval(this.heartbeat);
    // Un instante para que salga el aviso antes de cortar.
    const peer = this.peer;
    setTimeout(() => peer?.destroy(), 300);
  }
}

interface ClientHandlers {
  /** `hostOutdated`: el host tiene una versión de la app más antigua que la de este móvil. */
  onState: (state: RoomState, hostOutdated: boolean) => void;
  /** `failure`, solo con «error». */
  onStatus: (status: NetStatus, failure?: NetFailure) => void;
  onBye?: (reason: string) => void;
}

/** Jugador: envía acciones al host y recibe el estado. */
export class ClientTransport {
  /** Diferencia entre el reloj del host y el de este móvil (hostNow ≈ clockNow() + offset). */
  offset = 0;
  private bestRtt = Infinity;
  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  private everConnected = false;
  private closed = false;
  /** Se ha dejado de intentar (sala no encontrada o demasiados fallos) hasta que se pulse «Reintentar». */
  private stopped = false;
  /** Intentos fallidos desde la última vez que hubo conexión. */
  private fails = 0;
  private attemptTimer: ReturnType<typeof setTimeout> | undefined;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  /** Partes recibidas de un mensaje largo. */
  private parts: string[] = [];
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private lastSeen = 0;
  private pings = 0;
  private unavailable = 0;
  private receiver: PhotoReceiver | null = null;
  private photoReport: PhotoReport | null = null;
  private unknownCats: string[] = [];

  constructor(
    private code: string,
    private id: string,
    private name: string,
    private h: ClientHandlers,
  ) {}

  connect() {
    this.h.onStatus('connecting');
    this.newPeer();
    this.pingTimer = setInterval(() => this.ping(), 2000);
    document.addEventListener('visibilitychange', this.onVisible);
  }

  /** Empieza un intento desde cero, con una conexión nueva al servidor. */
  private newPeer() {
    this.clearTimers();
    this.dropConn();
    const old = this.peer;
    const peer = new Peer({ debug: 0 });
    this.peer = peer;
    old?.destroy();
    const current = () => !this.closed && !this.stopped && peer === this.peer;
    this.startAttempt(() => 'server');

    // También salta al recuperar el servidor de señalización: si ya se habla con el host, no hay que tocar nada.
    peer.on('open', () => current() && !this.conn?.open && this.dial());
    peer.on('disconnected', () => {
      setTimeout(() => current() && !peer.destroyed && peer.disconnected && peer.reconnect(), 1500);
    });
    peer.on('error', (err) => {
      // Son errores del servidor de señalización: la conexión con el host, si está abierta, sigue funcionando.
      if (!current() || this.conn?.open) return;
      if (errType(err) !== 'peer-unavailable') return this.fail(this.conn ? 'host' : 'server');
      if (!this.everConnected) return this.stop('notfound');
      // El host ya no está en el servidor: tras varios intentos, damos la sala por cerrada.
      if (++this.unavailable >= 5) {
        this.h.onBye?.('Se ha perdido la conexión con el host.');
        return this.close('ended');
      }
      this.fail('host');
    });
  }

  /** Llama al host a través del servidor, que ya tiene que estar conectado. */
  private dial() {
    if (!this.peer?.open) return this.newPeer();
    this.clearTimers();
    this.dropConn();
    const conn = this.peer.connect(hostPeerId(this.code), { reliable: true, serialization: 'json' });
    this.conn = conn;
    this.startAttempt(() => (conn.peerConnection?.remoteDescription ? 'direct' : 'host'));
    conn.on('open', () => {
      if (conn !== this.conn) return;
      this.clearTimers();
      this.everConnected = true;
      this.fails = 0;
      this.unavailable = 0;
      this.lastSeen = clockNow();
      this.h.onStatus('open');
      this.send({ t: 'hello', id: this.id, name: this.name, p: PROTOCOL, v: APP_VERSION });
      this.pings = 0;
      this.ping();
      this.receiver = new PhotoReceiver(
        openPhotoChannel(conn.peerConnection),
        this.photoReport,
        this.unknownCats,
        (id, blob) => this.onPhoto(id, blob),
        (data) => addRoomCategories(cleanCategories(data)),
      );
    });
    conn.on('data', (raw) => conn === this.conn && this.onData(raw as HostMsg | PartMsg));
    conn.on('close', () => conn === this.conn && this.fail('direct'));
    // Con la conexión abierta, un error suelto no la corta; si la corta, llega también «close».
    conn.on('error', () => conn === this.conn && !conn.open && this.fail('direct'));
  }

  /** Olvida la conexión antes de cerrarla: si no, su propio «close» se tomaría por un corte y se reconectaría en bucle. */
  private dropConn() {
    const { conn } = this;
    this.conn = null;
    this.receiver = null;
    this.parts = [];
    conn?.close();
  }

  private clearTimers() {
    clearTimeout(this.attemptTimer);
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = null;
  }

  private startAttempt(reached: () => NetFailure) {
    this.attemptTimer = setTimeout(() => this.fail(reached(), true), ATTEMPT_MS);
  }

  /** El intento ha fallado o se ha cortado la conexión: se vuelve a probar o, si ya van muchos, se avisa. */
  private fail(failure: NetFailure, fresh = false) {
    if (this.closed || this.stopped || this.retryTimer) return;
    this.clearTimers();
    this.dropConn();
    if (++this.fails >= (this.everConnected ? MAX_RECONNECT_ATTEMPTS : MAX_JOIN_ATTEMPTS)) {
      return this.stop('error', failure);
    }
    this.h.onStatus(this.everConnected ? 'reconnecting' : 'connecting');
    this.retryTimer = setTimeout(() => (fresh ? this.newPeer() : this.dial()), RETRY_MS);
  }

  private stop(status: 'notfound' | 'error', failure?: NetFailure) {
    this.stopped = true;
    this.clearTimers();
    this.dropConn();
    this.peer?.destroy();
    this.h.onStatus(status, failure);
  }

  private onData(msg: HostMsg | PartMsg) {
    this.lastSeen = clockNow();
    if (msg.t === 'part') {
      if (msg.i === 0) this.parts = [];
      this.parts.push(msg.d);
      if (this.parts.length < msg.n) return;
      const json = this.parts.join('');
      this.parts = [];
      this.onData(JSON.parse(json) as HostMsg);
    } else if (msg.t === 'state') {
      // Primera estimación grosera hasta que lleguen los «pong».
      if (this.bestRtt === Infinity) this.offset = msg.now - clockNow();
      this.h.onState(msg.s, !msg.v || msg.v < APP_VERSION);
    } else if (msg.t === 'pong') {
      const local = clockNow();
      const rtt = local - msg.c;
      // Nos quedamos con la medida de menor latencia (la más fiable) y la dejamos envejecer poco a poco.
      if (rtt <= this.bestRtt) {
        this.bestRtt = rtt;
        this.offset = msg.now - (msg.c + rtt / 2);
      }
      this.bestRtt *= 1.05;
      // Al principio, unas cuantas medidas seguidas para afinar.
      if (++this.pings < 5) setTimeout(() => this.ping(), 250);
    } else if (msg.t === 'version') {
      this.stop('error', msg.p > PROTOCOL ? 'oldApp' : 'oldHost');
    } else if (msg.t === 'bye') {
      this.h.onBye?.(msg.reason);
      this.close('ended');
    }
  }

  private ping() {
    if (this.closed || !this.conn?.open) return;
    if (this.everConnected && clockNow() - this.lastSeen > STALE_MS) {
      // Sin noticias del host: la conexión se ha quedado colgada (pantalla apagada, cambio de red…).
      this.fail('direct');
      return;
    }
    this.send({ t: 'ping', c: clockNow() });
  }

  // Al volver a la app no se espera al siguiente intento: puede que se haya salido a cambiar de Wi-Fi.
  private onVisible = () => {
    if (document.visibilityState === 'visible' && !this.closed && !this.conn?.open) this.retry();
  };

  private send(msg: ClientMsg) {
    try {
      if (this.conn?.open) void this.conn.send(msg);
    } catch {
      /* conexión cerrándose */
    }
  }

  /** Fotos que faltan en este móvil: se piden al host, y otra vez si se corta la conexión. */
  needPhotos(report: PhotoReport) {
    this.photoReport = report;
    this.receiver?.request(report);
  }

  /** Categorías de la partida que este móvil no conoce: se piden sus datos al host. */
  needCategories(ids: string[]) {
    this.unknownCats = ids;
    this.receiver?.requestCategories(ids);
  }

  private async onPhoto(id: string, blob: Blob) {
    const ok = await receivePhoto(id, blob);
    const r = this.photoReport;
    if (ok && r) this.photoReport = { ...r, ids: r.ids.filter((x) => x !== id) };
    return ok;
  }

  act(a: Action) {
    this.send({ t: 'act', a });
  }

  /** Vuelve a intentar desde cero (botón «Reintentar»). */
  retry() {
    this.fails = 0;
    this.stopped = false;
    this.h.onStatus(this.everConnected ? 'reconnecting' : 'connecting');
    this.newPeer();
  }

  close(status: NetStatus = 'ended') {
    if (this.closed) return;
    this.closed = true;
    this.clearTimers();
    if (this.pingTimer) clearInterval(this.pingTimer);
    document.removeEventListener('visibilitychange', this.onVisible);
    this.dropConn();
    this.peer?.destroy();
    this.h.onStatus(status);
  }
}
