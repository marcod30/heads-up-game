// Lo justo del formato ZIP para las copias de seguridad, sin añadir una librería.
// Al escribir no se comprime (las fotos ya lo están). Al leer se admite también «deflate», por si
// alguien descomprime la copia y la vuelve a comprimir en un ordenador.

const LOCAL = 0x04034b50;
const CENTRAL = 0x02014b50;
const END = 0x06054b50;
const UTF8 = 0x0800;
const MAX_ENTRIES = 0xffff;
const MAX_SIZE = 0xffffffff;

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** Cabecera binaria a partir de pares [bytes, valor], en little-endian. */
function record(fields: [2 | 4, number][]): Uint8Array<ArrayBuffer> {
  const out = new DataView(new ArrayBuffer(fields.reduce((n, [size]) => n + size, 0)));
  let at = 0;
  for (const [size, value] of fields) {
    if (size === 2) out.setUint16(at, value, true);
    else out.setUint32(at, value, true);
    at += size;
  }
  return new Uint8Array(out.buffer);
}

export async function writeZip(files: { name: string; data: Blob }[]): Promise<Blob> {
  const now = new Date();
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const body: BlobPart[] = [];
  const index: BlobPart[] = [];
  let offset = 0;
  let indexSize = 0;
  for (const { name, data } of files) {
    const nameBytes = new TextEncoder().encode(name);
    const crc = crc32(new Uint8Array(await data.arrayBuffer()));
    // Campos comunes a las dos cabeceras: versión, opciones, sin compresión, fecha, CRC, tamaños y nombre.
    const common: [2 | 4, number][] = [
      [2, 20], [2, UTF8], [2, 0], [2, time], [2, date], [4, crc], [4, data.size], [4, data.size], [2, nameBytes.length], [2, 0],
    ];
    const local = record([[4, LOCAL], ...common]);
    const central = record([[4, CENTRAL], [2, 20], ...common, [2, 0], [2, 0], [2, 0], [4, 0], [4, offset]]);
    body.push(local, nameBytes, data);
    index.push(central, nameBytes);
    offset += local.length + nameBytes.length + data.size;
    indexSize += central.length + nameBytes.length;
  }
  if (files.length >= MAX_ENTRIES || offset + indexSize >= MAX_SIZE) throw new Error('Demasiado grande para un ZIP');
  const end = record([[4, END], [2, 0], [2, 0], [2, files.length], [2, files.length], [4, indexSize], [4, offset], [2, 0]]);
  return new Blob([...body, ...index, end], { type: 'application/zip' });
}

interface Entry {
  method: number;
  crc: number;
  packedSize: number;
  size: number;
  offset: number;
}

export interface ZipReader {
  names: string[];
  /** Contenido de un archivo; null si no está, está dañado o pasa de maxBytes. */
  read: (name: string, maxBytes: number) => Promise<Uint8Array<ArrayBuffer> | null>;
}

const view = async (blob: Blob) => new DataView(await blob.arrayBuffer());

/** Descomprime sin pasar de `size` bytes (un archivo manipulado podría declarar menos de lo que ocupa). */
async function inflate(packed: Blob, size: number): Promise<Uint8Array<ArrayBuffer> | null> {
  const out = new Uint8Array(size);
  let at = 0;
  const reader = packed.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return at === size ? out : null;
    if (at + value.length > size) {
      void reader.cancel();
      return null;
    }
    out.set(value, at);
    at += value.length;
  }
}

/** Abre un ZIP leyendo solo su índice. Lanza un error si no es un ZIP válido. */
export async function openZip(file: Blob): Promise<ZipReader> {
  // El cierre del ZIP está al final, detrás como mucho de un comentario de 64 KB.
  const tail = await view(file.slice(Math.max(0, file.size - 22 - 0xffff)));
  let at = tail.byteLength - 22;
  while (at >= 0 && tail.getUint32(at, true) !== END) at--;
  if (at < 0) throw new Error('No es un ZIP');
  const count = tail.getUint16(at + 10, true);
  const indexSize = tail.getUint32(at + 12, true);
  const indexAt = tail.getUint32(at + 16, true);

  const index = await view(file.slice(indexAt, indexAt + indexSize));
  const entries = new Map<string, Entry>();
  let p = 0;
  for (let i = 0; i < count; i++) {
    if (index.getUint32(p, true) !== CENTRAL) throw new Error('Índice dañado');
    const nameLength = index.getUint16(p + 28, true);
    const name = new TextDecoder().decode(new Uint8Array(index.buffer, p + 46, nameLength));
    entries.set(name, {
      method: index.getUint16(p + 10, true),
      crc: index.getUint32(p + 16, true),
      packedSize: index.getUint32(p + 20, true),
      size: index.getUint32(p + 24, true),
      offset: index.getUint32(p + 42, true),
    });
    p += 46 + nameLength + index.getUint16(p + 30, true) + index.getUint16(p + 32, true);
  }

  return {
    names: [...entries.keys()],
    read: async (name, maxBytes) => {
      const e = entries.get(name);
      if (!e || e.size > maxBytes) return null;
      try {
        const head = await view(file.slice(e.offset, e.offset + 30));
        if (head.getUint32(0, true) !== LOCAL) return null;
        const start = e.offset + 30 + head.getUint16(26, true) + head.getUint16(28, true);
        const packed = file.slice(start, start + e.packedSize);
        let bytes: Uint8Array<ArrayBuffer> | null = null;
        if (e.method === 0) bytes = new Uint8Array(await packed.arrayBuffer());
        else if (e.method === 8) bytes = await inflate(packed, e.size);
        return bytes && bytes.length === e.size && crc32(bytes) === e.crc ? bytes : null;
      } catch {
        return null;
      }
    },
  };
}
