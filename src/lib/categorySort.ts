import { useState } from 'react';
import type { GameId } from '../components/GameMenu';

export type CategorySort = 'az' | 'za' | 'builtin' | 'custom' | 'count-asc' | 'count-desc';

const DEFAULT_SORT: CategorySort = 'az';

/** Opciones del desplegable. `unit`: qué se cuenta en cada juego (palabras o respuestas). */
export const sortOptions = (unit: string): { value: CategorySort; label: string }[] => [
  { value: 'az', label: 'Alfabético (A-Z)' },
  { value: 'za', label: 'Alfabético (Z-A)' },
  { value: 'builtin', label: 'Por defecto primero' },
  { value: 'custom', label: 'Propias primero' },
  { value: 'count-asc', label: `Número de ${unit} (asc.)` },
  { value: 'count-desc', label: `Número de ${unit} (desc.)` },
];

const collator = new Intl.Collator('es', { sensitivity: 'base', numeric: true });

/** Copia ordenada. En los criterios no alfabéticos, los empates van siempre de la A a la Z. */
export function sortCategories<T extends { name: string; custom?: boolean }>(
  list: readonly T[],
  sort: CategorySort,
  count: (c: T) => number,
): T[] {
  const byName = (a: T, b: T) => collator.compare(a.name, b.name);
  const own = (c: T) => Number(!!c.custom);
  const compare: Record<CategorySort, (a: T, b: T) => number> = {
    az: byName,
    za: (a, b) => byName(b, a),
    builtin: (a, b) => own(a) - own(b) || byName(a, b),
    custom: (a, b) => own(b) - own(a) || byName(a, b),
    'count-asc': (a, b) => count(a) - count(b) || byName(a, b),
    'count-desc': (a, b) => count(b) - count(a) || byName(a, b),
  };
  return [...list].sort(compare[sort]);
}

/** Orden elegido en un juego; se recuerda en el móvil. */
export function useCategorySort(game: GameId): [CategorySort, (sort: CategorySort) => void] {
  const key = `${game}:category-sort`;
  const [sort, setSort] = useState<CategorySort>(() => {
    try {
      const saved = localStorage.getItem(key);
      return sortOptions('').find((o) => o.value === saved)?.value ?? DEFAULT_SORT;
    } catch {
      return DEFAULT_SORT;
    }
  });
  const change = (next: CategorySort) => {
    setSort(next);
    try {
      localStorage.setItem(key, next);
    } catch {
      /* modo privado */
    }
  };
  return [sort, change];
}
