import type { CaraSettings } from './types';
import { CLOCK_OPTIONS, DEFAULT_CLOCK } from './net/protocol';

const SETTINGS_KEY = 'caraacara:settings';
const NAME_KEY = 'caraacara:name';
const ID_KEY = 'caraacara:player-id';

export const DEFAULT_CARA_SETTINGS: CaraSettings = {
  clockSec: DEFAULT_CLOCK,
  sound: true,
  music: true,
  syncPhotos: false,
  keepPlayed: false,
};

export function loadCaraSettings(): CaraSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    const s: CaraSettings = raw ? { ...DEFAULT_CARA_SETTINGS, ...JSON.parse(raw) } : DEFAULT_CARA_SETTINGS;
    return CLOCK_OPTIONS.includes(s.clockSec) ? s : { ...s, clockSec: DEFAULT_CLOCK };
  } catch {
    return DEFAULT_CARA_SETTINGS;
  }
}

export function saveCaraSettings(s: CaraSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    /* modo privado */
  }
}

export function loadName(): string {
  try {
    return localStorage.getItem(NAME_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveName(name: string): void {
  try {
    localStorage.setItem(NAME_KEY, name.trim());
  } catch {
    /* modo privado */
  }
}

/**
 * Identificador de este jugador. Se guarda por pestaña (sessionStorage): si el móvil
 * recarga la página o se le apaga la pantalla, vuelve a la sala como el mismo jugador.
 */
export function playerId(): string {
  try {
    let id = sessionStorage.getItem(ID_KEY);
    if (!id) {
      id = `p-${Math.random().toString(36).slice(2, 10)}`;
      sessionStorage.setItem(ID_KEY, id);
    }
    return id;
  } catch {
    return `p-${Math.random().toString(36).slice(2, 10)}`;
  }
}
