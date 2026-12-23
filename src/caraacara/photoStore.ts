// Lo que se guarda en este móvil (IndexedDB): las fotos, las categorías creadas por el usuario y el borrador.
// Las fotos se identifican por el hash de su contenido: la misma foto tiene el mismo identificador en todos los móviles y nunca se guarda ni se envía dos veces.

const DB_NAME = 'caraacara-photos';
const DB_VERSION = 2;
const STORE = 'photos';
const CATEGORIES = 'categories';
const DRAFTS = 'drafts';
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
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      for (const name of [STORE, CATEGORIES, DRAFTS]) {
        if (!req.result.objectStoreNames.contains(name)) req.result.createObjectStore(name);
      }
    };
    req.onsuccess = () => {
      // Si otra pestaña trae una versión nueva de la base de datos, no se la bloqueamos.
      req.result.onversionchange = () => {
        req.result.close();
        db = null;
      };
      resolve(req.result);
    };
    req.onerror = () => reject(req.error);
  }).catch((err) => {
    db = null; // para poder reintentarlo
    throw err;
  });
  return db;
}

async function write(store: string, change: (s: IDBObjectStore) => void): Promise<void> {
  const tx = (await openDb()).transaction(store, 'readwrite');
  change(tx.objectStore(store));
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
  });
}

async function read<T>(store: string, query: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const req = query((await openDb()).transaction(store).objectStore(store));
  return new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/** Guarda una foto y devuelve su identificador (el que va en `photo` de la carta). */
export async function savePhoto(blob: Blob): Promise<string> {
  const id = await hashPhoto(blob);
  await write(STORE, (s) => s.put(blob, id));
  return id;
}

export const deletePhotos = (ids: string[]) => write(STORE, (s) => ids.forEach((id) => s.delete(id)));

export const readPhotoIds = async () => (await read(STORE, (s) => s.getAllKeys())).map(String);

export const readCategories = () => read<unknown[]>(CATEGORIES, (s) => s.getAll());
export const writeCategory = (c: { id: string }) => write(CATEGORIES, (s) => s.put(c, c.id));
export const deleteCategory = (id: string) => write(CATEGORIES, (s) => s.delete(id));

const DRAFT_KEY = 'actual';
export const readDraft = () => read<unknown>(DRAFTS, (s) => s.get(DRAFT_KEY));
export const writeDraft = (draft: unknown) => write(DRAFTS, (s) => (draft ? s.put(draft, DRAFT_KEY) : s.delete(DRAFT_KEY)));

/** Foto guardada en este móvil, o null si no está (o no se puede leer). */
export async function loadPhoto(id: string): Promise<Blob | null> {
  try {
    return (await read<Blob | undefined>(STORE, (s) => s.get(id))) ?? null;
  } catch {
    return null;
  }
}
