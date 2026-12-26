/**
 * Colores para las categorías propias, los mismos en los dos juegos (incluyen todos los de las de serie).
 * Con el de «al azar» son 14: 2 filas de 7 (ver .color-row).
 */
export const CATEGORY_COLORS = [
  '#ff6b6b', '#ffb347', '#ffd93d', '#a3e635', '#7ee081', '#22c55e',
  '#4ecdc4', '#6bcbff', '#6c9cff', '#a78bfa', '#e879f9', '#f472b6', '#ff8fab',
];

export const randomColor = () => CATEGORY_COLORS[Math.floor(Math.random() * CATEGORY_COLORS.length)];
