// Envío de fotos del host a los demás móviles.
//
// Van por un canal de datos propio dentro de la conexión WebRTC que ya existe: el canal de la partida es JSON,
// no admite mensajes de más de 16 KB y lleva los relojes. Al ser un canal «negociado» no hay que volver a pasar por
// el servidor de señalización. Las fotos se envían de una en una, en trozos y con poco en cola, para no
// retrasar los mensajes de la partida.
//
//   jugador → host   want  (lista completa de fotos que le faltan; sustituye a la anterior)
//                    got   (foto recibida y comprobada)
//   host → jugador   file  (cabecera; detrás van los trozos binarios)
//                    none  (el host tampoco la tiene)

const CHANNEL_ID = 100;
const CHUNK_BYTES = 16 * 1024;
const MAX_QUEUED_BYTES = 64 * 1024;
export const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
const MAX_WANTED = 2000;
const PHOTO_TYPES = ['image/webp', 'image/jpeg', 'image/png', 'image/avif', 'image/gif'];

type ToHost = { t: 'want'; ids: string[] } | { t: 'got'; id: string };
type ToPlayer = { t: 'file'; id: string; type: string; size: number } | { t: 'none'; id: string };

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
  /** Fotos que van a salir antes, en orden. Se consulta antes de cada envío. */
  upcoming: () => string[];
}

/** Host: envía a un jugador las fotos que le faltan. */
export class PhotoSender {
  /** Pedidas y sin confirmar. */
  private missing = new Set<string>();
  /** Pedidas y sin enviar. */
  private queue = new Set<string>();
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

  close() {
    this.queue.clear();
    this.missing.clear();
    this.dc.close();
  }

  private onMessage(msg: ToHost | null) {
    if (msg?.t === 'want' && Array.isArray(msg.ids)) {
      const ids = msg.ids.slice(0, MAX_WANTED).filter((id) => typeof id === 'string' && this.source.isKnown(id));
      this.missing = new Set(ids);
      this.queue = new Set(ids.filter((id) => id !== this.sending));
      this.onChange();
      void this.pump();
    } else if (msg?.t === 'got' && this.missing.delete(msg.id)) {
      this.queue.delete(msg.id);
      this.onChange();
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
      while (this.queue.size && this.dc.readyState === 'open') {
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
    if (!blob || !isSendable(blob.type, blob.size)) return this.send({ t: 'none', id });
    const bytes = await blob.arrayBuffer();
    this.send({ t: 'file', id, type: blob.type, size: bytes.byteLength });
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
  private file: { id: string; type: string; size: number; received: number; chunks: ArrayBuffer[] } | null = null;

  constructor(
    private dc: RTCDataChannel,
    private wanted: string[],
    /** Comprueba y guarda la foto; devuelve false si no vale. */
    private onPhoto: (id: string, blob: Blob) => Promise<boolean>,
  ) {
    dc.onopen = () => this.sendWanted();
    dc.onmessage = (e) => this.onMessage(e.data);
    if (dc.readyState === 'open') this.sendWanted();
  }

  request(ids: string[]) {
    const nothingToSay = !ids.length && !this.wanted.length;
    this.wanted = ids;
    if (this.dc.readyState === 'open' && !nothingToSay) this.send({ t: 'want', ids });
  }

  private sendWanted() {
    if (this.wanted.length) this.send({ t: 'want', ids: this.wanted });
  }

  private onMessage(data: unknown) {
    if (data instanceof ArrayBuffer) return this.onChunk(data);
    const msg = parse<ToPlayer>(data);
    this.file =
      msg?.t === 'file' && isSendable(msg.type, msg.size)
        ? { id: msg.id, type: msg.type, size: msg.size, received: 0, chunks: [] }
        : null;
  }

  private onChunk(chunk: ArrayBuffer) {
    const f = this.file;
    if (!f) return;
    f.chunks.push(chunk);
    f.received += chunk.byteLength;
    if (f.received < f.size) return;
    this.file = null;
    if (f.received > f.size) return;
    void this.onPhoto(f.id, new Blob(f.chunks, { type: f.type })).then(
      (ok) => ok && this.send({ t: 'got', id: f.id }),
      () => {},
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
