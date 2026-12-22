import { MAX_ANSWER_LENGTH } from './customCategories';

const MAX_SIDE = 600;
const QUALITY = 0.8;

const encode = (canvas: HTMLCanvasElement, type: string) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, QUALITY));

/** Reduce una foto de la galería para que ocupe y tarde poco en enviarse. Lanza un error si no se puede leer. */
export async function shrinkPhoto(file: Blob): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext('2d')!;
    // Fondo blanco: los dibujos oscuros con transparencia no se verían sobre el fondo del juego.
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    // Safari no sabe crear WebP y devuelve un PNG (mucho más pesado): en ese caso, JPEG.
    const webp = await encode(canvas, 'image/webp');
    const blob = webp?.type === 'image/webp' ? webp : await encode(canvas, 'image/jpeg');
    if (!blob) throw new Error('No se ha podido reducir la foto');
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}

const CAMERA_NAME = /^(img|dsc|dscn|pxl|mvimg|vid|image|imagen|photo|foto|picture|screenshot|captura|whatsapp|fb|signal|telegram|descarga|download|unnamed|sin titulo)([^a-z]|$)/i;

/** «torre-eiffel.jpg» → «Torre eiffel». Vacío si el nombre es de los que pone la cámara o no dice nada. */
export function suggestAnswer(fileName: string): string {
  const base = fileName
    .normalize('NFC')
    .replace(/\.[^.]*$/, '')
    .replace(/\s*\(\d+\)$/, '')
    .replace(/[-_+.\s]+/g, ' ')
    .trim();
  const meaningful = /\p{L}{2}/u.test(base) && !/\d{4}/.test(base) && !/^[0-9a-f ]{16,}$/i.test(base);
  if (!meaningful || base.length > MAX_ANSWER_LENGTH || CAMERA_NAME.test(base.normalize('NFD').replace(/[\u0300-\u036f]/g, ''))) return '';
  return base[0].toLocaleUpperCase('es') + base.slice(1);
}
