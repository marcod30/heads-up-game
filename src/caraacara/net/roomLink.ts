// Códigos de sala y enlaces para unirse (…/#sala=K7QM).

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sin 0/O ni 1/I/L para que no se confundan
const PEER_PREFIX = 'caraacara-v1-';

export function newRoomCode(): string {
  return Array.from({ length: 4 }, () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]).join('');
}

export function normalizeCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4);
}

export const isValidCode = (code: string) => code.length === 4 && [...code].every((ch) => ALPHABET.includes(ch));

/** Identificador del host en el servidor de señalización de PeerJS. */
export const hostPeerId = (code: string) => PEER_PREFIX + code;

export function joinUrl(code: string): string {
  return `${location.origin}${location.pathname}#sala=${code}`;
}

/** Lee (y quita de la barra de direcciones) el código de sala si se ha abierto un enlace de invitación. */
export function readRoomCodeFromUrl(): string | null {
  const match = /[#&]sala=([A-Za-z0-9]{4})/.exec(location.hash);
  if (!match) return null;
  history.replaceState(null, '', location.pathname + location.search);
  const code = normalizeCode(match[1]);
  return isValidCode(code) ? code : null;
}

const ROOM_KEY = 'caraacara:room';

/** Recuerda (por pestaña) la sala a la que se ha unido el jugador, para volver si recarga la página. */
export function rememberRoom(code: string | null): void {
  try {
    if (code) sessionStorage.setItem(ROOM_KEY, code);
    else sessionStorage.removeItem(ROOM_KEY);
  } catch {
    /* modo privado */
  }
}

export function rememberedRoom(): string | null {
  try {
    const code = sessionStorage.getItem(ROOM_KEY);
    return code && isValidCode(code) ? code : null;
  } catch {
    return null;
  }
}
