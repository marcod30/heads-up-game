import type { GameId } from '../components/GameMenu';
import { openZip, writeZip } from './zip';

// Copias de seguridad de las categorías propias: un ZIP con categorias.json y, en Cara a Cara, las fotos.
// Cada juego tiene la suya.

const APP = 'heads-up-game';
const VERSION = 1;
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
  let manifest: { app?: unknown; version?: unknown; game?: unknown; categories?: unknown } | null = null;
  try {
    if (bytes) manifest = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    /* se trata abajo como copia no válida */
  }
  if (manifest?.app !== APP) throw new BackupError('Ese .zip no es una copia de categorías de este juego.');
  if (manifest.game !== game) {
    const other = GAME_NAMES[manifest.game as GameId];
    throw new BackupError(
      other ? `Esa copia es de ${other}: restáurala en los ajustes de ese juego.` : 'Esa copia es de otro juego.',
    );
  }
  if (typeof manifest.version !== 'number' || manifest.version > VERSION) {
    throw new BackupError('Esa copia es de una versión más nueva del juego. Actualiza la app y vuelve a intentarlo.');
  }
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
  const name = `${FILE_NAMES[game]}-categorias-${day}.zip`;

  // En iPhone, una app instalada no tiene descargas: el menú de compartir permite «Guardar en Archivos».
  if ((navigator as Navigator & { standalone?: boolean }).standalone) {
    const file = new File([zip], name, { type: zip.type });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return true;
      } catch (err) {
        if ((err as DOMException).name === 'AbortError') return false;
        /* si no deja compartir, se intenta descargar */
      }
    }
  }

  const url = URL.createObjectURL(zip);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return true;
}
