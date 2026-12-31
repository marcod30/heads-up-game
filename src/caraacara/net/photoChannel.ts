// Envío de fotos y de categorías creadas por el host a los demás móviles.
//
// Van por un canal de datos propio dentro de la conexión WebRTC que ya existe: el canal de la partida es JSON,
// no admite mensajes de más de 16 KB y lleva los relojes. Al ser un canal «negociado» no hay que volver a pasar por
// el servidor de señalización. Las fotos se envían de una en una, en trozos y con poco en cola, para no
// retrasar los mensajes de la partida.
//
//   jugador → host   cats  (categorías de la partida que no conoce: las ha creado el host)
//                    want  (lista completa de fotos que le faltan en las categorías indicadas; sustituye a la anterior.
//                           Se envía aunque no falte ninguna, para que el host sepa que ya está listo)
//                    more  (sigue la lista de want cuando no cabe en un mensaje; las categorías van en el último)
//                    got   (foto recibida y comprobada)
//                    bad   (foto recibida, pero no vale)
//   host → jugador   cats  (cabecera; detrás van los trozos binarios con las categorías en JSON)
//                    file  (cabecera; detrás van los trozos binarios de la foto)
//                    none  (el host tampoco la tiene)

import type { ImageCategory } from '../types';
import type { PhotoProgress } from './protocol';

const CHANNEL_ID = 100;
const CHUNK_BYTES = 16 * 1024;
const MAX_QUEUED_BYTES = 64 * 1024;
export const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
const MAX_CATEGORIES_BYTES = 8 * 1024 * 1024;
/** Fotos que se piden en cada mensaje: con más, podría no caber (256 KB como máximo). */
const WANTED_PER_MSG = 2000;
const PHOTO_TYPES = ['image/webp', 'image/jpeg', 'image/png', 'image/avif', 'image/gif'];

type ToHost =
  | { t: 'cats'; ids: string[] }
  | ({ t: 'want' | 'more' } & PhotoReport)
  | { t: 'got' | 'bad'; id: string };
type ToPlayer =
  | { t: 'cats'; size: number }
  | { t: 'file'; id: string; type: string; size: number }
  | { t: 'none'; id: string };

/** Lo que un móvil cuenta al host cuando ha terminado de preparar las fotos por su cuenta. */
export interface PhotoReport {
  /** Fotos que le faltan. */
  ids: string[];
  /** Categorías que ha revisado. */
  cats: string[];
}

const isSendable = (type: string, size: number) => PHOTO_TYPES.includes(type) && size > 0 && size <= MAX_PHOTO_BYTES;

/** Hay que llamarla en los dos extremos; en el host, nada más llegar la conexión. */
export function openPhotoChannel(pc: RTCPeerConnection): RTCDataChannel {
  const dc = pc.createDataChannel('fotos', { negotiated: true, id: CHANNEL_ID, ordered: true });
  dc.binaryType = 'arraybuffer';
  dc.bufferedAmountLowThreshold = MAX_QUEUED_BYTES / 2;
  return dc;
}

function parse<T>(data: unknown): T | null {
  if (typeof data !== 'string') return null;
  try {
    const msg = JSON.parse(data) as T | null;
    return msg && typeof msg === 'object' ? msg : null;
  } catch {
    return null;
  }
}

export interface PhotoSource {
  /** Solo se sirven fotos de cartas del juego. */
  isKnown: (id: string) => boolean;
  load: (id: string) => Promise<Blob | null>;
  /** Datos de las categorías creadas por el usuario. */
  categories: (ids: string[]) => ImageCategory[];
  /** Fotos que van a salir antes, en orden. Se consulta antes de cada envío. */
  upcoming: () => string[];
}

/** Host: envía a un jugador las fotos que le faltan. */
export class PhotoSender {
  /** Pedidas y sin confirmar. */
  private missing = new Set<string>();
  /** Pedidas y sin enviar. */
  private queue = new Set<string>();
  /** Pedidas que no se le pueden dar (el host no las tiene o han llegado mal): no hay que esperarlas. */
  private unavailable = new Set<string>();
  /** Categorías que el jugador ya ha revisado. */
  private cats = new Set<string>();
  /** Categorías pedidas y sin enviar. */
  private catsAsked: string[] = [];
  private pumping = false;
  /** La que se está enviando ahora mismo. */
  private sending: string | null = null;

  constructor(
    private dc: RTCDataChannel,
    private source: PhotoSource,
    private onChange: () => void,
  ) {
    dc.onmessage = (e) => this.onMessage(parse<ToHost>(e.data));
  }

  get pending() {
    return this.missing.size;
  }

  isMissing(id: string) {
    return this.missing.has(id);
  }

  /** Cuántas fotos de una categoría tiene ya. Hasta que no la haya revisado, no se sabe: cuenta como ninguna. */
  progress(categoryId: string, ids: string[]): PhotoProgress {
    if (!this.cats.has(categoryId)) return { done: 0, total: ids.length, ready: false };
    const missing = ids.filter((id) => this.missing.has(id));
    return {
      done: ids.length - missing.length,
      total: ids.length,
      ready: missing.every((id) => this.unavailable.has(id)),
    };
  }

  close() {
    this.queue.clear();
    this.missing.clear();
    this.dc.close();
  }

  private onMessage(msg: ToHost | null) {
    if (msg?.t === 'cats' && Array.isArray(msg.ids)) {
      this.catsAsked = msg.ids;
      void this.pump();
    } else if ((msg?.t === 'want' || msg?.t === 'more') && Array.isArray(msg.ids) && Array.isArray(msg.cats)) {
      if (msg.t === 'want') {
        this.missing.clear();
        this.unavailable.clear();
        this.queue.clear();
      }
      for (const id of msg.ids.slice(0, WANTED_PER_MSG)) {
        if (typeof id !== 'string' || !this.source.isKnown(id)) continue;
        this.missing.add(id);
        if (id !== this.sending) this.queue.add(id);
      }
      // Hasta que no llega la lista entera no hay ninguna categoría revisada: aún no se sabe qué le falta.
      this.cats = new Set(msg.cats);
      this.onChange();
      void this.pump();
    } else if (msg?.t === 'got' && this.missing.delete(msg.id)) {
      this.queue.delete(msg.id);
      this.onChange();
    } else if (msg?.t === 'bad' && this.missing.has(msg.id)) {
      this.unavailable.add(msg.id);
    }
  }

  private takeNext(): string {
    const id = this.source.upcoming().find((x) => this.queue.has(x)) ?? [...this.queue][0];
    this.queue.delete(id);
    return id;
  }

  private async pump() {
    if (this.pumping) return;
    this.pumping = true;
    try {
      while ((this.catsAsked.length || this.queue.size) && this.dc.readyState === 'open') {
        // Primero las categorías: sin ellas, el jugador no sabe qué fotos pedir.
        if (this.catsAsked.length) {
          const ids = this.catsAsked;
          this.catsAsked = [];
          await this.sendCategories(ids);
          continue;
        }
        this.sending = this.takeNext();
        await this.sendPhoto(this.sending);
      }
    } catch {
      /* canal cerrándose: al reconectar, el jugador vuelve a pedir lo que le falte */
    } finally {
      this.sending = null;
      this.pumping = false;
    }
  }

  private async sendPhoto(id: string) {
    const blob = await this.source.load(id).catch(() => null);
    if (!blob || !isSendable(blob.type, blob.size)) {
      this.unavailable.add(id);
      return this.send({ t: 'none', id });
    }
    const bytes = await blob.arrayBuffer();
    this.send({ t: 'file', id, type: blob.type, size: bytes.byteLength });
    await this.sendBytes(bytes);
  }

  private async sendCategories(ids: string[]) {
    const bytes = new TextEncoder().encode(JSON.stringify(this.source.categories(ids))).buffer;
    this.send({ t: 'cats', size: bytes.byteLength });
    await this.sendBytes(bytes);
  }

  private async sendBytes(bytes: ArrayBuffer) {
    for (let at = 0; at < bytes.byteLength; at += CHUNK_BYTES) {
      await this.drain();
      this.dc.send(bytes.slice(at, at + CHUNK_BYTES));
    }
  }

  private send(msg: ToPlayer) {
    this.dc.send(JSON.stringify(msg));
  }

  /** Espera a que haya hueco en la cola de salida. */
  private drain(): Promise<void> {
    const { dc } = this;
    if (dc.bufferedAmount < MAX_QUEUED_BYTES || dc.readyState !== 'open') return Promise.resolve();
    return new Promise((resolve) => {
      const done = () => {
        dc.removeEventListener('bufferedamountlow', done);
        dc.removeEventListener('close', done);
        resolve();
      };
      dc.addEventListener('bufferedamountlow', done);
      dc.addEventListener('close', done);
    });
  }
}

/** Jugador: pide al host las fotos que faltan y las va recibiendo. */
export class PhotoReceiver {
  /** Lo que se está recibiendo: una foto o las categorías. */
  private file: { msg: Exclude<ToPlayer, { t: 'none' }>; received: number; chunks: ArrayBuffer[] } | null = null;

  constructor(
    private dc: RTCDataChannel,
    /** Null mientras el móvil está preparando las fotos por su cuenta. */
    private report: PhotoReport | null,
    private askedCats: string[],
    /** Comprueba y guarda la foto; devuelve false si no vale. */
    private onPhoto: (id: string, blob: Blob) => Promise<boolean>,
    private onCategories: (data: unknown) => void,
  ) {
    dc.onopen = () => this.sendAll();
    dc.onmessage = (e) => this.onMessage(e.data);
    if (dc.readyState === 'open') this.sendAll();
  }

  requestCategories(ids: string[]) {
    this.askedCats = ids;
    if (ids.length) this.send({ t: 'cats', ids });
  }

  request(report: PhotoReport) {
    this.report = report;
    this.sendReport();
  }

  private sendAll() {
    this.requestCategories(this.askedCats);
    this.sendReport();
  }

  private sendReport() {
    if (!this.report) return;
    const { ids, cats } = this.report;
    for (let at = 0; at === 0 || at < ids.length; at += WANTED_PER_MSG) {
      const next = at + WANTED_PER_MSG;
      this.send({ t: at === 0 ? 'want' : 'more', ids: ids.slice(at, next), cats: next < ids.length ? [] : cats });
    }
  }

  private onMessage(data: unknown) {
    if (data instanceof ArrayBuffer) return this.onChunk(data);
    const msg = parse<ToPlayer>(data);
    const ok =
      (msg?.t === 'file' && isSendable(msg.type, msg.size)) ||
      (msg?.t === 'cats' && msg.size > 0 && msg.size <= MAX_CATEGORIES_BYTES);
    this.file = ok ? { msg, received: 0, chunks: [] } : null;
  }

  private onChunk(chunk: ArrayBuffer) {
    const f = this.file;
    if (!f) return;
    f.chunks.push(chunk);
    f.received += chunk.byteLength;
    const { msg } = f;
    if (f.received < msg.size) return;
    this.file = null;
    if (f.received > msg.size) return;
    if (msg.t === 'cats') {
      void new Blob(f.chunks).text().then((text) => this.onCategories(parse(text)));
      return;
    }
    void this.onPhoto(msg.id, new Blob(f.chunks, { type: msg.type })).then(
      (ok) => this.send({ t: ok ? 'got' : 'bad', id: msg.id }),
      () => this.send({ t: 'bad', id: msg.id }),
    );
  }

  private send(msg: ToHost) {
    try {
      if (this.dc.readyState === 'open') this.dc.send(JSON.stringify(msg));
    } catch {
      /* canal cerrándose */
    }
  }
}
