import { APP, BackupError, checkManifest, isZip, VERSION, type RestorePlan } from '../lib/backup';
import { isCategoryCsv } from '../lib/customCategories';
import { fileSlug, readText } from '../lib/share';
import { photosOf, planRestore, prepareCaraRestore } from './backup';
import { ownCategories } from './customCategories';
import { MAX_PHOTO_BYTES } from './net/photoChannel';
import { loadPhoto } from './photoStore';

// Archivo para enviar categorías con fotos: un .txt con unas líneas para quien lo abra sin saber qué es y,
// debajo, un JSON con los datos y las fotos en base64. No es un .zip porque Chrome no deja compartirlos.

const MAX_FILE_BYTES = 200 * 1024 * 1024;

const toDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

export async function buildCaraShare(ids: string[]): Promise<File> {
  const list = ownCategories().filter((c) => ids.includes(c.id));
  const intro = [
    `Categorías de Cara a Cara: ${list.map((c) => c.name).join(', ')}.`,
    'Para usarlas, guarda este archivo y ábrelo en el juego: Cara a Cara, Crear, Importar.',
    new URL('./', location.href.split(/[?#]/)[0]).href,
  ];
  // Las fotos van una a una y al final, para no juntarlas todas en un solo texto.
  const manifest = JSON.stringify({ app: APP, version: VERSION, game: 'cara', categories: list });
  const parts: BlobPart[] = [`${intro.join('\n')}\n\n${manifest.slice(0, -1)},"photos":{`];
  let first = true;
  for (const id of photosOf(list)) {
    const photo = await loadPhoto(id);
    if (!photo) continue;
    parts.push(`${first ? '' : ','}\n${JSON.stringify(id)}:${JSON.stringify(await toDataUrl(photo))}`);
    first = false;
  }
  parts.push('}}\n');
  const name = (list.length === 1 && fileSlug(list[0].name)) || `${list.length}-categorias`;
  return new File(parts, `cara-a-cara-${name}.txt`, { type: 'text/plain' });
}

/** Contenido del JSON de un archivo compartido, o null si no es uno. */
export function parseShared(text: string): Record<string, unknown> | null {
  const start = text.search(/^\{/m);
  if (start < 0) return null;
  try {
    return JSON.parse(text.slice(start)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function fromDataUrl(url: unknown): Blob | null {
  const match = typeof url === 'string' ? /^data:(image\/(?:webp|jpeg|png|avif|gif));base64,/.exec(url) : null;
  if (!match) return null;
  try {
    const binary = atob((url as string).slice(match[0].length));
    if (binary.length > MAX_PHOTO_BYTES) return null;
    return new Blob([Uint8Array.from(binary, (ch) => ch.charCodeAt(0))], { type: match[1] });
  } catch {
    return null;
  }
}

/** Importa un archivo compartido (.txt) o una copia de seguridad (.zip). */
export async function prepareCaraImport(file: File): Promise<RestorePlan> {
  if (await isZip(file)) return prepareCaraRestore(file);
  if (file.size > MAX_FILE_BYTES) throw new BackupError('Ese archivo es demasiado grande.');
  const text = await readText(file);
  if (isCategoryCsv(text)) throw new BackupError('Ese archivo es de ¡Adivina!: ábrelo desde ese juego.');
  const shared = parseShared(text);
  if (!shared) throw new BackupError('Ese archivo no tiene categorías de Cara a Cara, o ha llegado incompleto.');
  checkManifest(shared, 'cara');
  const photos = (shared.photos ?? {}) as Record<string, unknown>;
  return planRestore(shared.categories, async (id) => (Object.hasOwn(photos, id) ? fromDataUrl(photos[id]) : null));
}
