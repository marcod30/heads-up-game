import { randomColor } from '../lib/categoryColors';
import { MAX_NAME_LENGTH } from '../lib/customCategories';
import { inOthersRoom, setOwnCategories } from './data';
import { forgetPhotos } from './media';
import {
  deleteCategory,
  loadPhoto,
  readCategories,
  readDraft,
  readPhotoIds,
  writeCategory,
  writeDraft,
} from './photoStore';
import type { ImageCard, ImageCategory, Level } from './types';

export const MAX_ANSWER_LENGTH = 30;
/** Con menos, el modo de 4 opciones tendría que rellenar con respuestas de otras categorías. */
export const MIN_CARDS = 4;
export const MAX_CARDS = 300;
/** Límite al leer categorías: las creadas o compartidas cuando se admitían 500 imágenes no se recortan. */
const MAX_CARDS_READ = 500;

const ID_PREFIX = 'propia-';

/** Carta a medio hacer: la respuesta y la dificultad son obligatorias para guardar la categoría. */
export interface DraftCard {
  id: string;
  photo: string;
  answer: string;
  level: Level | null;
}

export interface CategoryDraft {
  /** Null: categoría nueva. */
  id: string | null;
  name: string;
  emoji: string;
  /** Null: uno al azar, que se elige al guardar. */
  color: string | null;
  cards: DraftCard[];
}

const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;

export const newCard = (photo: string, answer: string): DraftCard => ({ id: `c-${uid()}`, photo, answer, level: null });

export const cleanAnswer = (raw: string) => raw.replace(/\s+/g, ' ').trim().slice(0, MAX_ANSWER_LENGTH).trim();

export const isComplete = (c: DraftCard) => c.level !== null && cleanAnswer(c.answer) !== '';

// ---------- Validación (lo guardado en el móvil y lo que llega del host) ----------

const isText = (x: unknown, max: number): x is string => typeof x === 'string' && x.length > 0 && x.length <= max;
const isLevel = (x: unknown): x is Level => x === 1 || x === 2 || x === 3;
const isPhoto = (x: unknown): x is string => typeof x === 'string' && /^sha256-[0-9a-f]{64}$/.test(x);

function cleanCategory(x: unknown): ImageCategory | null {
  const c = x as ImageCategory | null;
  if (!c || !isText(c.id, 60) || !c.id.startsWith(ID_PREFIX) || !isText(c.name, MAX_NAME_LENGTH)) return null;
  if (!isText(c.emoji, 40) || !/^#[0-9a-f]{3,8}$/i.test(c.color) || !Array.isArray(c.cards)) return null;
  const cards = (c.cards as (ImageCard | null)[])
    .slice(0, MAX_CARDS_READ)
    .filter((k) => !!k && isText(k.id, 60) && isText(k.answer, MAX_ANSWER_LENGTH) && isLevel(k.level) && isPhoto(k.photo))
    .map((k): ImageCard => ({ id: k!.id, answer: k!.answer, level: k!.level, photo: k!.photo }));
  if (!cards.length) return null;
  return { id: c.id, name: c.name, emoji: c.emoji, color: c.color, cards, custom: true };
}

export function cleanCategories(data: unknown): ImageCategory[] {
  return Array.isArray(data) ? data.map(cleanCategory).filter((c) => c !== null) : [];
}

// ---------- Categorías de este móvil ----------

let own: ImageCategory[] = [];

function setOwn(list: ImageCategory[]) {
  own = list;
  setOwnCategories(list);
}

export const ownCategories = () => own;

export async function loadOwnCategories(): Promise<void> {
  const list = cleanCategories(await readCategories().catch(() => []));
  // El identificador empieza por la fecha de creación: primero las más nuevas.
  setOwn(list.sort((a, b) => (a.id < b.id ? 1 : -1)));
}

/** Las fotos solo están en este móvil: pedimos al navegador que no las borre si le falta espacio. */
const keepStorage = () => void navigator.storage?.persist?.().catch(() => {});

/** Guarda la categoría (con todas las cartas completas). Lanza un error si el móvil no deja guardar. */
export async function saveOwnCategory(draft: CategoryDraft): Promise<void> {
  const category: ImageCategory = {
    id: draft.id ?? ID_PREFIX + uid(),
    name: draft.name.trim(),
    emoji: draft.emoji,
    color: draft.color ?? randomColor(),
    cards: draft.cards.map((c) => ({ id: c.id, photo: c.photo, answer: cleanAnswer(c.answer), level: c.level! })),
    custom: true,
  };
  await writeCategory(category);
  keepStorage();
  const old = own.find((c) => c.id === category.id);
  setOwn(old ? own.map((c) => (c === old ? category : c)) : [category, ...own]);
  if (old) await forgetUnused(old.cards);
}

/** Añade las categorías de una copia (con sus fotos ya guardadas) o sustituye las que tengan el mismo identificador. */
export async function restoreOwnCategories(list: ImageCategory[]): Promise<void> {
  for (const c of list) await writeCategory(c);
  keepStorage();
  const old = own.filter((c) => list.some((x) => x.id === c.id));
  await loadOwnCategories();
  await forgetUnused(old.flatMap((c) => c.cards), (await loadDraft())?.cards);
}

/** `keep`: cartas que se están editando y cuyas fotos no hay que borrar. */
export async function deleteOwnCategory(id: string, keep: DraftCard[]): Promise<void> {
  const old = own.find((c) => c.id === id);
  if (!old) return;
  await deleteCategory(id);
  setOwn(own.filter((c) => c !== old));
  await forgetUnused(old.cards, keep);
}

/** Borra las fotos de estas cartas, salvo las que use otra categoría o el borrador. */
export async function forgetUnused(cards: { photo?: string }[], keep: DraftCard[] = []): Promise<void> {
  const used = new Set([...own.flatMap((c) => c.cards), ...keep].map((c) => c.photo));
  await forgetPhotos([...new Set(cards.map((c) => c.photo))].filter((p) => p !== undefined).filter((p) => !used.has(p)));
}

// ---------- Categorías recibidas en la sala de otro ----------

/** Categoría de otro guardada en este móvil. */
export interface KeptCategory {
  name: string;
  /** Imágenes guardadas: pueden faltar si se sale antes de recibirlas todas. */
  cards: number;
  total: number;
}

let keeping: Promise<unknown> = Promise.resolve();

/**
 * Guarda como propias las que no se tengan ya. Mientras dura la partida solo las que han llegado enteras
 * (por si se cierra la app sin salir de la sala); al salir (`leaving`), también las incompletas.
 */
export function keepCategories(list: ImageCategory[], leaving: boolean): Promise<KeptCategory[]> {
  const run = async () => {
    const kept: KeptCategory[] = [];
    for (const c of list) {
      if (!c.custom || own.some((x) => x.id === c.id)) continue;
      const stored = await Promise.all(c.cards.map(async (k) => !!k.photo && (await loadPhoto(k.photo)) !== null));
      const cards = c.cards.filter((_, i) => stored[i]);
      if (!cards.length || (!leaving && cards.length < c.cards.length)) continue;
      const mine: ImageCategory = { ...c, cards };
      await writeCategory(mine);
      kept.push({ name: c.name, cards: cards.length, total: c.cards.length });
      setOwn([mine, ...own]);
    }
    if (kept.length) keepStorage();
    return kept;
  };
  // De una en una: la última puede seguir en marcha al salir de la sala.
  const result = keeping.then(run);
  keeping = result.catch(() => {});
  return result;
}

/** Borra las fotos que no son de ninguna categoría de este móvil ni del borrador (las recibidas en salas de otros). */
export async function dropUnusedPhotos(): Promise<void> {
  try {
    // Se mira lo guardado, no lo que hay en memoria: si algo no se puede leer, no se borra nada.
    const used = new Set(JSON.stringify([await readCategories(), await readDraft()]).match(/sha256-[0-9a-f]{64}/g));
    const unused = (await readPhotoIds()).filter((id) => !used.has(id));
    // Dentro de una sala hacen falta: ya se borrarán al salir.
    if (!inOthersRoom()) await forgetPhotos(unused);
  } catch {
    /* se intentará la próxima vez que se abra la app */
  }
}

// ---------- Borrador (se guarda solo, para seguir donde se dejó) ----------

export async function loadDraft(): Promise<CategoryDraft | null> {
  return ((await readDraft().catch(() => null)) as CategoryDraft | null | undefined) ?? null;
}

export const saveDraft = (draft: CategoryDraft | null) => writeDraft(draft).catch(() => {});

export function draftFrom(c: ImageCategory): CategoryDraft {
  const cards = c.cards.map((k) => ({ id: k.id, photo: k.photo!, answer: k.answer, level: k.level }));
  return { id: c.id, name: c.name, emoji: c.emoji, color: c.color, cards };
}

/** ¿Se perdería algo al descartar el borrador? */
export function hasChanges(draft: CategoryDraft): boolean {
  const saved = own.find((c) => c.id === draft.id);
  return saved ? JSON.stringify(draftFrom(saved)) !== JSON.stringify(draft) : draft.cards.length > 0 || !!draft.name.trim();
}
