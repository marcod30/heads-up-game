import type { ImageCard } from './types';

const loaded = new Set<string>();

/**
 * Descarga las fotos antes de jugar para que aparezcan al instante.
 * El service worker las guarda también, así que después funcionan sin conexión.
 * Nunca falla: si alguna no llega a tiempo se mostrará su respuesta como texto.
 */
export function preloadImages(cards: ImageCard[], timeoutMs = 10000): Promise<void> {
  const pending = cards
    .map((c) => c.src)
    .filter((src): src is string => Boolean(src) && !loaded.has(src!))
    .map(
      (src) =>
        new Promise<void>((resolve) => {
          const img = new Image();
          img.onload = () => {
            loaded.add(src);
            resolve();
          };
          img.onerror = () => resolve();
          img.src = src;
        }),
    );
  if (!pending.length) return Promise.resolve();
  return Promise.race([
    Promise.all(pending).then(() => undefined),
    new Promise<void>((r) => setTimeout(r, timeoutMs)),
  ]);
}

/** Pinta la imagen de una carta (foto o emoji) ocupando el hueco disponible. */
export function CardImage({ card, className = '' }: { card: ImageCard; className?: string }) {
  if (card.src) {
    return <img className={`card-img card-img--photo ${className}`} src={card.src} alt="" draggable={false} />;
  }
  return (
    <span className={`card-img card-img--emoji ${className}`} role="img" aria-label="Imagen a adivinar">
      {card.emoji}
    </span>
  );
}
