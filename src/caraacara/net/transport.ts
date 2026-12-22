import { Peer, type DataConnection } from 'peerjs';
import { cleanCategories } from '../customCategories';
import { addRoomCategories, findCard, findCategories, isKnownPhoto, photoIdOf, photoIdsOf } from '../data';
import type { RoomEngine } from '../engine';
import { hasPhoto, readPhoto, receivePhoto } from '../media';
import { clockNow, type Action, type ClientMsg, type HostMsg, type PhotoProgress, type RoomState } from './protocol';
import { openPhotoChannel, PhotoReceiver, PhotoSender, type PhotoReport, type PhotoSource } from './photoChannel';
import { hostPeerId, newRoomCode } from './roomLink';

// Conexión entre móviles con WebRTC (PeerJS). El servidor público de PeerJS solo se usa para que los
// móviles se encuentren; después los mensajes van directos de un móvil a otro por la red local.

export type NetStatus = 'connecting' | 'open' | 'reconnecting' | 'notfound' | 'ended' | 'error';

const errType = (err: unknown) => (err as { type?: string } | null)?.type ?? '';
const HEARTBEAT_MS = 3000;
const STALE_MS = 9000;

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

    peer.on('open', () => {
      if (this.closed || peer !== this.peer) return;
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
    if (conn.peerConnection) {
      this.senders.set(conn, new PhotoSender(openPhotoChannel(conn.peerConnection), this.photos, this.reportPhotos));
    }
    conn.on('data', (raw) => this.onData(conn, raw as ClientMsg));
    conn.on('close', () => this.drop(conn));
    conn.on('error', () => this.drop(conn));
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
      this.conns.set(conn, msg.id);
      this.engine.addPlayer(msg.id, String(msg.name ?? ''));
      this.sendTo(conn, { t: 'state', s: this.engine.getSnapshot(), now: clockNow() });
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
      if (conn.open) void conn.send(msg);
    } catch {
      /* conexión cerrándose */
    }
  }

  private broadcast() {
    const msg: HostMsg = { t: 'state', s: this.engine.getSnapshot(), now: clockNow() };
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
    if (this.heartbeat) clearInterval(this.heartbeat);
    // Un instante para que salga el aviso antes de cortar.
    const peer = this.peer;
    setTimeout(() => peer?.destroy(), 300);
  }
}

interface ClientHandlers {
  onState: (state: RoomState) => void;
  onStatus: (status: NetStatus) => void;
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
  private retries = 0;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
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

  private newPeer() {
    this.peer?.destroy();
    const peer = new Peer({ debug: 0 });
    this.peer = peer;
    peer.on('open', () => this.dial());
    peer.on('disconnected', () => {
      if (!this.closed && !peer.destroyed) setTimeout(() => !this.closed && !peer.destroyed && peer.reconnect(), 1500);
    });
    peer.on('error', (err) => {
      if (this.closed) return;
      if (errType(err) === 'peer-unavailable') {
        if (!this.everConnected) return this.h.onStatus('notfound');
        // El host ya no está en el servidor: tras varios intentos, damos la sala por cerrada.
        if (++this.unavailable >= 5) {
          this.h.onBye?.('Se ha perdido la conexión con el host.');
          return this.close('ended');
        }
      }
      this.scheduleRetry();
    });
  }

  private dial() {
    if (this.closed || !this.peer || this.peer.destroyed) return;
    if (this.peer.disconnected) return this.newPeer();
    this.conn?.close();
    const conn = this.peer.connect(hostPeerId(this.code), { reliable: true, serialization: 'json' });
    this.conn = conn;
    conn.on('open', () => {
      if (conn !== this.conn) return;
      this.everConnected = true;
      this.retries = 0;
      this.unavailable = 0;
      this.lastSeen = clockNow();
      this.h.onStatus('open');
      this.send({ t: 'hello', id: this.id, name: this.name });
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
    conn.on('data', (raw) => conn === this.conn && this.onData(raw as HostMsg));
    conn.on('close', () => conn === this.conn && this.scheduleRetry());
    conn.on('error', () => conn === this.conn && this.scheduleRetry());
  }

  private onData(msg: HostMsg) {
    this.lastSeen = clockNow();
    if (msg.t === 'state') {
      // Primera estimación grosera hasta que lleguen los «pong».
      if (this.bestRtt === Infinity) this.offset = msg.now - clockNow();
      this.h.onState(msg.s);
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
    } else if (msg.t === 'bye') {
      this.h.onBye?.(msg.reason);
      this.close('ended');
    }
  }

  private ping() {
    if (this.closed || !this.conn?.open) return;
    if (this.everConnected && clockNow() - this.lastSeen > STALE_MS) {
      // Sin noticias del host: la conexión se ha quedado colgada (pantalla apagada, cambio de red…).
      this.scheduleRetry();
      return;
    }
    this.send({ t: 'ping', c: clockNow() });
  }

  private onVisible = () => {
    if (document.visibilityState === 'visible' && !this.closed && !this.conn?.open) this.scheduleRetry(0);
  };

  private scheduleRetry(delay = 2000) {
    if (this.closed || this.retryTimer) return;
    if (++this.retries > 25) {
      this.h.onStatus('error');
      return;
    }
    this.h.onStatus(this.everConnected ? 'reconnecting' : 'connecting');
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      if (!this.peer || this.peer.destroyed || this.peer.disconnected) this.newPeer();
      else this.dial();
    }, delay);
  }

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
    this.retries = 0;
    this.closed = false;
    this.h.onStatus('connecting');
    this.newPeer();
  }

  close(status: NetStatus = 'ended') {
    if (this.closed) return;
    this.closed = true;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    if (this.pingTimer) clearInterval(this.pingTimer);
    document.removeEventListener('visibilitychange', this.onVisible);
    this.conn?.close();
    this.peer?.destroy();
    this.h.onStatus(status);
  }
}
