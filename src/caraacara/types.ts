/** Una carta: una imagen (foto o emoji) y su respuesta. */
export interface ImageCard {
  /** Único entre todas las categorías, igual en todos los móviles (se envía por la red). */
  id: string;
  answer: string;
  /** Emoji que hace de imagen… */
  emoji?: string;
  /** …o ruta a una foto dentro de public/ (por ejemplo ./img/animales/perro.webp). */
  src?: string;
}

export interface ImageCategory {
  id: string;
  name: string;
  emoji: string;
  color: string;
  cards: ImageCard[];
  /** Aviso opcional que se muestra al elegirla. */
  note?: string;
}

export interface CaraSettings {
  /** Segundos de reloj de cada jugador. */
  clockSec: number;
  sound: boolean;
  music: boolean;
}
