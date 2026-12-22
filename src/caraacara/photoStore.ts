// Fotos guardadas en este móvil (IndexedDB), identificadas por el hash de su contenido:
// la misma foto tiene el mismo identificador en todos los móviles y nunca se guarda ni se envía dos veces.

const DB_NAME = 'caraacara-photos';
const STORE = 'photos';
const HASH_PREFIX = 'sha256-';

/** ¿Es una foto guardada por hash? (Si no, el identificador es la ruta de una foto de public/.) */
export const isHashId = (id: string) => id.startsWith(HASH_PREFIX);

/** Identificador de una foto a partir de su contenido. Necesita HTTPS o localhost (crypto.subtle). */
export async function hashPhoto(blob: Blob): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
  return HASH_PREFIX + [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

let db: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  db ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }).catch((err) => {
    db = null; // para poder reintentarlo
    throw err;
  });
  return db;
}

/** Guarda una foto y devuelve su identificador (el que va en `photo` de la carta). */
export async function savePhoto(blob: Blob): Promise<string> {
  const id = await hashPhoto(blob);
  const tx = (await openDb()).transaction(STORE, 'readwrite');
  tx.objectStore(STORE).put(blob, id);
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
  });
  return id;
}

/** Foto guardada en este móvil, o null si no está (o no se puede leer). */
export async function loadPhoto(id: string): Promise<Blob | null> {
  try {
    const req = (await openDb()).transaction(STORE).objectStore(STORE).get(id);
    return await new Promise<Blob | null>((resolve, reject) => {
      req.onsuccess = () => resolve((req.result as Blob | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}
