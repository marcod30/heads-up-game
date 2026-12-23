import type { Category } from '../types';
import { APP, BackupError, compareBackup, createBackup, isZip, openBackup, type RestorePlan } from './backup';
import { fileSlug, readText } from './share';

const STORAGE_KEY = 'adivina:custom-categories';
const ID_PREFIX = 'custom-';
const DEFAULT_COLOR = '#6c9cff';

export const MAX_WORD_LENGTH = 60;
export const MAX_WORDS = 1000;
export const MAX_NAME_LENGTH = 30;

/** Emojis propuestos en el selector (además, se puede escribir cualquier otro). Son 3 filas de 7 (ver .emoji-grid). */
export const EMOJI_CHOICES = [
  '⭐', '🎉', '🎵', '🎮', '📚', '🎨', '🎬',
  '🍕', '☕', '⚽', '🏆', '🚗', '✈️', '🏖️',
  '🐶', '🦄', '👑', '👻', '❤️', '😂', '🌍',
];

// ---------- Guardado en el móvil ----------

function isCategory(x: unknown): x is Category {
  const c = x as Category;
  return (
    !!c &&
    typeof c.id === 'string' &&
    typeof c.name === 'string' &&
    typeof c.emoji === 'string' &&
    typeof c.color === 'string' &&
    Array.isArray(c.words) &&
    c.words.every((w) => typeof w === 'string')
  );
}

export function loadCustomCategories(): Category[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter(isCategory).map((c) => ({ ...c, custom: true })) : [];
  } catch {
    return [];
  }
}

/** Devuelve false si no se ha podido guardar (modo privado, almacenamiento lleno…). */
export function saveCustomCategories(list: Category[]): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

export function newCategoryId(): string {
  return `${ID_PREFIX}${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

// ---------- Copia de seguridad e importación ----------

/** Categorías de una copia, sin fiarse de su contenido. */
function cleanCategories(data: unknown): Category[] {
  if (!Array.isArray(data)) return [];
  return data
    .filter(isCategory)
    .filter((c) => c.id.startsWith(ID_PREFIX) && c.id.length <= 60 && /^#[0-9a-f]{3,8}$/i.test(c.color))
    .map((c) => ({
      id: c.id,
      name: c.name.trim().slice(0, MAX_NAME_LENGTH),
      emoji: c.emoji.slice(0, 40),
      color: c.color,
      words: mergeWords([], c.words).words,
      custom: true,
    }))
    .filter((c) => c.name && c.emoji && c.words.length > 0);
}

export const buildAdivinaBackup = (list: Category[]) => createBackup('adivina', list);

/** `save` guarda la lista completa; devuelve false si no se puede. */
export async function prepareAdivinaRestore(
  file: File,
  current: Category[],
  save: (list: Category[]) => boolean,
): Promise<RestorePlan> {
  return planRestore((await openBackup('adivina', file)).categories, current, save);
}

function planRestore(data: unknown, current: Category[], save: (list: Category[]) => boolean): RestorePlan {
  const incoming = cleanCategories(data);
  if (!incoming.length) throw new BackupError('Ese archivo no tiene ninguna categoría que se pueda recuperar.');
  const { added, changed, same } = compareBackup(cleanCategories(current), incoming);
  return {
    added: added.length,
    replaced: changed.map((c) => c.name),
    same,
    apply: async () => {
      const merged = [...added, ...current.map((c) => changed.find((x) => x.id === c.id) ?? c)];
      if (!save(merged)) throw new Error('No se ha podido guardar');
      return null;
    },
  };
}

// ---------- Compartir (.csv) ----------

// Una fila por palabra. Con «;» y la marca del principio, Excel en español lo abre bien.
const CSV_HEADER = ['Categoría', 'Emoji', 'Color', 'Palabra', 'Id'];

const csvCell = (text: string) => (/[;"\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text);

export async function buildAdivinaShare(list: Category[]): Promise<File> {
  const rows = list.flatMap((c) => c.words.map((w) => [c.name, c.emoji, c.color, w, c.id]));
  const csv = `\uFEFF${[CSV_HEADER, ...rows].map((r) => r.map(csvCell).join(';')).join('\r\n')}\r\n`;
  const name = (list.length === 1 && fileSlug(list[0].name)) || `${list.length}-categorias`;
  return new File([csv], `adivina-${name}.csv`, { type: 'text/csv' });
}

const plainText = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();

/** Columnas del .csv de categorías, o null si es una lista de palabras corriente. */
function readCsvHeader(text: string) {
  const line = text.replace(/^\uFEFF/, '').split(/\r\n|\n|\r/, 1)[0];
  for (const sep of [';', ',', '\t']) {
    const cells = splitCsvLine(line, sep).map(plainText);
    const [name, emoji, color, word, id] = CSV_HEADER.map((h) => cells.indexOf(plainText(h)));
    if (name >= 0 && word >= 0) return { sep, name, emoji, color, word, id };
  }
  return null;
}

export const isCategoryCsv = (text: string) => readCsvHeader(text) !== null;

/** ¿Es un archivo para compartir (de cualquiera de los dos juegos) y no una lista de palabras? */
export const isSharedFile = (text: string) => isCategoryCsv(text) || new RegExp(`^\\{"app":"${APP}"`, 'm').test(text);

/** Categorías del .csv. Admite filas añadidas a mano sin emoji, color ni identificador. */
function parseCategoryCsv(text: string, current: Category[]): Category[] {
  const col = readCsvHeader(text)!;
  const byName = new Map<string, Category>();
  for (const line of text.replace(/^\uFEFF/, '').split(/\r\n|\n|\r/).slice(1)) {
    const cells = splitCsvLine(line, col.sep).map((c) => c.trim());
    const at = (i: number) => (i >= 0 ? (cells[i] ?? '') : '');
    const name = at(col.name).slice(0, MAX_NAME_LENGTH).trim();
    if (!name) continue;
    // Dos categorías distintas pueden llamarse igual: manda el identificador, si lo hay.
    const rowId = at(col.id).startsWith(ID_PREFIX) ? at(col.id) : '';
    const groupKey = rowId || [...byName.keys()].find((k) => key(byName.get(k)!.name) === key(name)) || key(name);
    let c = byName.get(groupKey);
    if (!c) {
      c = { id: rowId, name, emoji: '', color: '', words: [], custom: true };
      byName.set(groupKey, c);
    }
    // Al guardar desde Excel, los emojis pueden acabar convertidos en interrogaciones.
    if (!c.emoji && !/^\?*$/.test(at(col.emoji))) c.emoji = at(col.emoji);
    if (!c.color && /^#[0-9a-f]{3,8}$/i.test(at(col.color))) c.color = at(col.color);
    c.words.push(at(col.word));
  }
  return [...byName.values()].map((c) => {
    // Sin identificador (hecho a mano), se toma por la que ya se llame igual, para no duplicarla al reimportar.
    const same = current.find((x) => (c.id ? x.id === c.id : key(x.name) === key(c.name)));
    return {
      ...c,
      id: c.id || same?.id || newCategoryId(),
      emoji: c.emoji || same?.emoji || EMOJI_CHOICES[0],
      color: c.color || same?.color || DEFAULT_COLOR,
    };
  });
}

/** Importa un .csv compartido o una copia .zip. Devuelve null si es una lista de palabras corriente. */
export async function prepareAdivinaImport(
  file: File,
  current: Category[],
  save: (list: Category[]) => boolean,
): Promise<RestorePlan | null> {
  if (await isZip(file)) return prepareAdivinaRestore(file, current, save);
  const text = await readText(file);
  if (isCategoryCsv(text)) return planRestore(parseCategoryCsv(text, current), current, save);
  if (isSharedFile(text)) throw new BackupError('Ese archivo es de Cara a Cara: ábrelo desde ese juego.');
  return null;
}

// ---------- Palabras ----------

/** Limpia una palabra: espacios sobrantes, comillas sueltas y longitud máxima. */
export function cleanWord(raw: string): string {
  return raw
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^["'«“]+|["'»”]+$/g, '')
    .trim()
    .slice(0, MAX_WORD_LENGTH);
}

const key = (w: string) => w.toLocaleLowerCase('es').normalize('NFC');

/**
 * Añade palabras a una lista sin repetir (sin distinguir mayúsculas).
 * Devuelve la lista nueva y cuántas se han añadido, repetido o descartado por el límite.
 */
export function mergeWords(current: string[], incoming: string[]) {
  const seen = new Set(current.map(key));
  const words = [...current];
  let added = 0;
  let duplicates = 0;
  let overLimit = 0;
  for (const raw of incoming) {
    const w = cleanWord(raw);
    if (!w) continue;
    if (seen.has(key(w))) {
      duplicates++;
      continue;
    }
    if (words.length >= MAX_WORDS) {
      overLimit++;
      continue;
    }
    seen.add(key(w));
    words.push(w);
    added++;
  }
  return { words, added, duplicates, overLimit };
}

// ---------- Lectura de archivos ----------

/** Separa una línea CSV respetando las comillas ("a, b" cuenta como una sola celda). */
function splitCsvLine(line: string, sep: string): string[] {
  const cells: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        quoted = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === sep) {
      cells.push(cell);
      cell = '';
    } else {
      cell += ch;
    }
  }
  cells.push(cell);
  return cells;
}

/** Excel en español suele usar «;» como separador; elegimos el que más aparece. */
function detectSeparator(lines: string[]): string {
  const sample = lines.slice(0, 20).join('\n');
  const counts = [',', ';', '\t'].map((s) => [s, sample.split(s).length - 1] as const);
  counts.sort((a, b) => b[1] - a[1]);
  return counts[0][1] > 0 ? counts[0][0] : ',';
}

/**
 * Extrae palabras de un archivo:
 * - .txt: una palabra o expresión por línea.
 * - .csv: cada celda no vacía es una palabra (cualquier columna o fila).
 */
export function parseWordFile(name: string, text: string): string[] {
  const lines = text.replace(/^﻿/, '').split(/\r\n|\n|\r/);
  const isCsv = /\.csv$/i.test(name);
  if (!isCsv) return lines;
  const sep = detectSeparator(lines);
  return lines.flatMap((l) => splitCsvLine(l, sep));
}

export async function readWordFiles(files: FileList | File[]): Promise<{ words: string[]; rejected: string[]; shared: string[] }> {
  const words: string[] = [];
  const rejected: string[] = [];
  /** Archivos con categorías completas: no son listas de palabras. */
  const shared: string[] = [];
  for (const file of Array.from(files)) {
    const ok = /\.(csv|txt)$/i.test(file.name) || file.type === 'text/plain' || file.type === 'text/csv';
    const text = ok ? await readText(file) : '';
    if (ok && isSharedFile(text)) {
      shared.push(file.name);
      continue;
    }
    if (!ok || file.size > 1_000_000) {
      rejected.push(file.name);
      continue;
    }
    words.push(...parseWordFile(file.name, text));
  }
  return { words, rejected, shared };
}
