// Cara a Cara se juega con el móvil en vertical (cada jugador ve su mitad).

type LockableOrientation = ScreenOrientation & { lock?: (o: string) => Promise<void> };

/** Pantalla completa y bloqueo en vertical (Android; iOS lo ignora). Llamar dentro de un toque. */
export async function enterPortraitFullscreen(): Promise<void> {
  try {
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    }
    await (screen.orientation as LockableOrientation).lock?.('portrait');
  } catch {
    /* no soportado: no pasa nada */
  }
}

export async function exitFullscreen(): Promise<void> {
  try {
    screen.orientation?.unlock?.();
    if (document.fullscreenElement) await document.exitFullscreen();
  } catch {
    /* sin efecto */
  }
}
