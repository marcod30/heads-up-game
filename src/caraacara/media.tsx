import { useState, useSyncExternalStore } from 'react';
import { isKnownPhoto, photoIdOf } from './data';
import { deletePhotos, hashPhoto, isHashId, loadPhoto, savePhoto } from './photoStore';
import type { ImageCard } from './types';

/** Fotos listas para pintar en este móvil: identificador de la foto → URL. */
const urls = new Map<string, string>();
const listeners = new Set<() => void>();

function setUrl(id: string, url: string) {
  urls.set(id, url);
  listeners.forEach((fn) => fn());
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/** Prepara una foto que ya está en el móvil o que se puede descargar de la web. Nunca falla. */
async function prepare(id: string): Promise<void> {
  if (isHashId(id)) {
    const blob = await loadPhoto(id);
    if (blob && !urls.has(id)) setUrl(id, URL.createObjectURL(blob));
    return;
  }
  await new Promise<void>((resolve) => {
    const img = new Image();
    img.onload = () => {
      if (!urls.has(id)) setUrl(id, id);
      resolve();
    };
    img.onerror = () => resolve();
    img.src = id;
  });
}

/**
 * Prepara las fotos antes de jugar para que aparezcan al instante.
 * El service worker guarda las de la web, así que después funcionan sin conexión.
 * Nunca falla: las que no estén listas a tiempo salen en missingPhotos().
 */
export function preloadImages(cards: ImageCard[], timeoutMs = 10000): Promise<void> {
  const pending = missingPhotos(cards).map(prepare);
  if (!pending.length) return Promise.resolve();
  return Promise.race([
    Promise.all(pending).then(() => undefined),
    new Promise<void>((r) => setTimeout(r, timeoutMs)),
  ]);
}

/** Fotos de estas cartas que aún no se pueden pintar en este móvil, primero las de las cartas más fáciles. */
export function missingPhotos(cards: ImageCard[]): string[] {
  const ids = [...cards].sort((a, b) => a.level - b.level).map(photoIdOf);
  return [...new Set(ids)].filter((id): id is string => id !== undefined && !urls.has(id));
}

/** Prepara fotos guardadas en este móvil para poder pintarlas. */
export async function preparePhotos(ids: string[]): Promise<void> {
  await Promise.all(ids.filter((id) => !urls.has(id)).map(prepare));
}

/** Guarda una foto añadida por el usuario, lista para pintar. Devuelve su identificador. */
export async function addPhoto(blob: Blob): Promise<string> {
  const id = await savePhoto(blob);
  if (!urls.has(id)) setUrl(id, URL.createObjectURL(blob));
  return id;
}

/** Borra fotos que ya no usa ninguna categoría de este móvil. */
export async function forgetPhotos(ids: string[]): Promise<void> {
  for (const id of ids) {
    const url = urls.get(id);
    if (url) URL.revokeObjectURL(url);
    urls.delete(id);
  }
  if (ids.length) await deletePhotos(ids).catch(() => {});
}

export const hasPhoto = (id: string) => urls.has(id);

/** Host: contenido de una foto para enviarla a otro móvil. */
export async function readPhoto(id: string): Promise<Blob | null> {
  if (isHashId(id)) return loadPhoto(id);
  const res = await fetch(id);
  return res.ok ? res.blob() : null;
}

/** Jugador: foto recibida del host. Devuelve false si no es de ninguna carta o su contenido no coincide. */
export async function receivePhoto(id: string, blob: Blob): Promise<boolean> {
  if (!isKnownPhoto(id)) return false;
  if (isHashId(id)) {
    if ((await hashPhoto(blob)) !== id) return false;
    // Si no se puede guardar (almacenamiento lleno, modo privado…), sirve igualmente para esta partida.
    await savePhoto(blob).catch(() => {});
  }
  if (!urls.has(id)) setUrl(id, URL.createObjectURL(blob));
  return true;
}

/** Pinta la imagen de una carta (foto o emoji) ocupando el hueco disponible. */
export function CardImage({ card, className = '' }: { card: Pick<ImageCard, 'emoji' | 'src' | 'photo'>; className?: string }) {
  const id = card.photo ?? card.src;
  const ready = useSyncExternalStore(subscribe, () => (id ? urls.get(id) : undefined));
  const [broken, setBroken] = useState<string | null>(null);
  if (id) {
    const url = ready ?? card.src;
    if (!url || url === broken) {
      return <span className={`card-img card-img--waiting ${className}`}>La imagen aún no ha llegado…</span>;
    }
    return (
      <img
        className={`card-img card-img--photo ${className}`}
        src={url}
        alt=""
        draggable={false}
        onError={() => setBroken(url)}
      />
    );
  }
  return (
    <span className={`card-img card-img--emoji ${className}`} role="img" aria-label="Imagen a adivinar">
      {card.emoji}
    </span>
  );
}
