// Entregar archivos al usuario: con el menú de compartir del móvil o, si no se puede, descargándolos.

export function downloadFile(file: File): void {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export type ShareResult = 'shared' | 'cancelled' | 'downloaded';

/**
 * Hay que llamarla directamente en el toque, con el archivo ya preparado: si no, el navegador no abre el menú.
 * Chrome solo comparte algunos tipos (.csv y .txt sí, .zip no) y canShare() no lo avisa: se sabe al intentarlo.
 */
export async function shareFile(file: File): Promise<ShareResult> {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return 'shared';
    } catch (err) {
      if ((err as DOMException).name === 'AbortError') return 'cancelled';
      /* no deja compartirlo: se descarga */
    }
  }
  downloadFile(file);
  return 'downloaded';
}

/** Nombre de archivo sin acentos ni símbolos: algunos navegadores y apps los rechazan. */
export function fileSlug(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

/** Texto de un archivo. Excel en español suele guardar los .csv en Windows-1252 en vez de UTF-8. */
export async function readText(file: Blob): Promise<string> {
  const bytes = await file.arrayBuffer();
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}
