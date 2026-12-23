import { BackupError, compareBackup, createBackup, openBackup, type RestorePlan } from '../lib/backup';
import { cleanCategories, forgetUnused, loadDraft, ownCategories, restoreOwnCategories } from './customCategories';
import { MAX_PHOTO_BYTES } from './net/photoChannel';
import { hashPhoto, loadPhoto, savePhoto } from './photoStore';

const EXTENSIONS: Record<string, string> = {
  'image/webp': 'webp',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/avif': 'avif',
  'image/gif': 'gif',
};

export const photosOf = (list: { cards: { photo?: string }[] }[]) =>
  [...new Set(list.flatMap((c) => c.cards.map((k) => k.photo)))].filter((id) => id !== undefined);

/** Copia de las categorías propias: los datos y cada foto una sola vez, con su hash como nombre. */
export async function buildCaraBackup(): Promise<Blob> {
  const list = ownCategories();
  const files: { name: string; data: Blob }[] = [];
  for (const id of photosOf(list)) {
    const data = await loadPhoto(id);
    if (data) files.push({ name: `fotos/${id}.${EXTENSIONS[data.type] ?? 'jpg'}`, data });
  }
  return createBackup('cara', list, files);
}

export async function prepareCaraRestore(file: File): Promise<RestorePlan> {
  const backup = await openBackup('cara', file);
  return planRestore(backup.categories, async (id) => {
    for (const [type, ext] of Object.entries(EXTENSIONS)) {
      const bytes = await backup.read(`fotos/${id}.${ext}`, MAX_PHOTO_BYTES);
      if (bytes) return new Blob([bytes], { type });
    }
    return null;
  });
}

/** `readPhoto` saca una foto del archivo; aquí se comprueba que su contenido coincide con su identificador. */
export function planRestore(data: unknown, readPhoto: (id: string) => Promise<Blob | null>): RestorePlan {
  const incoming = cleanCategories(data);
  if (!incoming.length) throw new BackupError('Ese archivo no tiene ninguna categoría que se pueda recuperar.');
  const { added, changed, same } = compareBackup(cleanCategories(ownCategories()), incoming);
  return {
    added: added.length,
    replaced: changed.map((c) => c.name),
    same,
    apply: async () => {
      const list = [...added, ...changed];
      const lost = new Set<string>();
      try {
        for (const id of photosOf(list)) {
          if (await loadPhoto(id)) continue;
          const blob = await readPhoto(id);
          if (blob && (await hashPhoto(blob)) === id) await savePhoto(blob);
          else lost.add(id);
        }
        const complete = list
          .map((c) => ({ ...c, cards: c.cards.filter((k) => !lost.has(k.photo!)) }))
          .filter((c) => c.cards.length > 0);
        await restoreOwnCategories(complete);
      } catch (err) {
        // Si se llena el móvil a medias, que no queden fotos sueltas ocupando sitio.
        await forgetUnused(photosOf(list).map((photo) => ({ photo })), (await loadDraft())?.cards);
        throw err;
      }
      if (!lost.size) return null;
      return lost.size === 1 ? 'falta 1 imagen que no estaba bien en el archivo' : `faltan ${lost.size} imágenes que no estaban bien en el archivo`;
    },
  };
}
