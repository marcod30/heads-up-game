/** Dificultad de una carta dentro de su categoría: 1 fácil, 2 media, 3 difícil. */
export type Level = 1 | 2 | 3;

/** Una carta: una imagen (foto o emoji) y su respuesta. */
export interface ImageCard {
  /** Único entre todas las categorías, igual en todos los móviles (se envía por la red). */
  id: string;
  answer: string;
  level: Level;
  /** Emoji que hace de imagen… */
  emoji?: string;
  /** …o ruta a una foto dentro de public/ (por ejemplo ./img/animales/perro.webp). */
  src?: string;
  /** …o identificador (hash) de una foto guardada en el móvil; los demás la reciben del host (ver photoStore.ts). */
  photo?: string;
}

export interface ImageCategory {
  id: string;
  name: string;
  emoji: string;
  color: string;
  cards: ImageCard[];
  /** Aviso opcional que se muestra al elegirla. */
  note?: string;
  /** Creada por un usuario (en este móvil o en el del host). */
  custom?: boolean;
}

export interface CaraSettings {
  /** Segundos de reloj de cada jugador. */
  clockSec: number;
  sound: boolean;
  music: boolean;
  /** Salas que cree este móvil: no empezar un duelo hasta que todos tengan sus imágenes. */
  syncPhotos: boolean;
  /** Al salir de la sala de otro, guardar las categorías suyas que se hayan jugado. */
  keepPlayed: boolean;
}
