import type { GameId } from '../components/GameMenu';
import { downloadFile, shareFile } from './share';
import { openZip, writeZip } from './zip';

// Copias de seguridad de las categorías propias: un ZIP con categorias.json y, en Cara a Cara, las fotos.
// Cada juego tiene la suya.

export const APP = 'heads-up-game';
export const VERSION = 1;
const MANIFEST = 'categorias.json';
const MAX_MANIFEST_BYTES = 20 * 1024 * 1024;

export const GAME_NAMES: Record<GameId, string> = { adivina: '¡Adivina!', cara: 'Cara a Cara' };
const FILE_NAMES: Record<GameId, string> = { adivina: 'adivina', cara: 'cara-a-cara' };

/** Error con un mensaje pensado para el usuario. */
export class BackupError extends Error {}

export function createBackup(game: GameId, categories: unknown[], files: { name: string; data: Blob }[] = []): Promise<Blob> {
  const manifest = { app: APP, version: VERSION, game, createdAt: new Date().toISOString(), categories };
  const data = new Blob([JSON.stringify(manifest, null, 2)], { type: 'application/json' });
  return writeZip([{ name: MANIFEST, data }, ...files]);
}

interface Manifest {
  app?: unknown;
  version?: unknown;
  game?: unknown;
  categories?: unknown;
}

/** Comprueba que el archivo es de este juego y de una versión conocida. */
export function checkManifest(manifest: Manifest | null, game: GameId): asserts manifest is Manifest {
  if (manifest?.app !== APP) throw new BackupError('Ese archivo no tiene categorías de este juego.');
  if (manifest.game !== game) {
    const other = GAME_NAMES[manifest.game as GameId];
    throw new BackupError(other ? `Ese archivo es de ${other}: ábrelo desde ese juego.` : 'Ese archivo es de otro juego.');
  }
  if (typeof manifest.version !== 'number' || manifest.version > VERSION) {
    throw new BackupError('Ese archivo es de una versión más nueva del juego. Actualiza la app y vuelve a intentarlo.');
  }
}

/** ¿Es un ZIP? Se mira el contenido: al descargarlo, el nombre puede haber cambiado. */
export async function isZip(file: Blob): Promise<boolean> {
  const [p, k] = new Uint8Array(await file.slice(0, 2).arrayBuffer());
  return p === 0x50 && k === 0x4b;
}

export interface OpenBackup {
  /** Sin validar: cada juego comprueba las suyas. */
  categories: unknown;
  read: (name: string, maxBytes: number) => Promise<Uint8Array<ArrayBuffer> | null>;
}

export async function openBackup(game: GameId, file: Blob): Promise<OpenBackup> {
  const zip = await openZip(file).catch(() => {
    throw new BackupError('Ese archivo no es un .zip válido o está dañado.');
  });
  // Al volver a comprimirla en un ordenador, todo puede quedar dentro de una carpeta.
  const path = zip.names
    .filter((n) => (n === MANIFEST || n.endsWith(`/${MANIFEST}`)) && !n.startsWith('__MACOSX/'))
    .sort((a, b) => a.length - b.length)[0];
  const bytes = path ? await zip.read(path, MAX_MANIFEST_BYTES) : null;
  let manifest: Manifest | null = null;
  try {
    if (bytes) manifest = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    /* se trata abajo como copia no válida */
  }
  checkManifest(manifest, game);
  const folder = path.slice(0, -MANIFEST.length);
  return { categories: manifest.categories, read: (name, max) => zip.read(folder + name, max) };
}

/** Lo que pasaría al restaurar una copia; no cambia nada hasta llamar a `apply`. */
export interface RestorePlan {
  added: number;
  /** Nombres de las categorías que ya existen y son distintas: se sustituyen. */
  replaced: string[];
  /** Ya están igual en el móvil. */
  same: number;
  /** Restaura y devuelve un aviso si algo no se ha podido recuperar. */
  apply: () => Promise<string | null>;
}

/** Compara la copia con lo que hay en el móvil (las dos listas, ya validadas igual). */
export function compareBackup<T extends { id: string; name: string }>(current: T[], incoming: T[]) {
  const saved = new Map(current.map((c) => [c.id, c]));
  const added = incoming.filter((c) => !saved.has(c.id));
  const changed = incoming.filter((c) => saved.has(c.id) && JSON.stringify(saved.get(c.id)) !== JSON.stringify(c));
  return { added, changed, same: incoming.length - added.length - changed.length };
}

/** Entrega la copia al usuario. Devuelve false si la cancela. */
export async function deliverBackup(game: GameId, zip: Blob): Promise<boolean> {
  const d = new Date();
  const day = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
  const file = new File([zip], `${FILE_NAMES[game]}-categorias-${day}.zip`, { type: zip.type });

  // En iPhone, una app instalada no tiene descargas: el menú de compartir permite «Guardar en Archivos».
  if ((navigator as Navigator & { standalone?: boolean }).standalone) return (await shareFile(file)) !== 'cancelled';
  downloadFile(file);
  return true;
}
