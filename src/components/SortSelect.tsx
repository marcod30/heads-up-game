import { sortOptions, type CategorySort } from '../lib/categorySort';

interface Props {
  value: CategorySort;
  onChange: (sort: CategorySort) => void;
  unit: 'palabras' | 'respuestas';
}

/** Desplegable para ordenar las categorías. */
export function SortSelect({ value, onChange, unit }: Props) {
  return (
    <div className="sort-select">
      <select aria-label="Ordenar categorías" value={value} onChange={(e) => onChange(e.target.value as CategorySort)}>
        {sortOptions(unit).map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}
