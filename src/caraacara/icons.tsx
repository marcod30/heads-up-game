import type { ReactNode } from 'react';

// Iconos de los duelos. El tamaño lo pone el CSS de cada botón.

const icon = (paths: ReactNode, strokeWidth: number) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    {paths}
  </svg>
);

export const PassIcon = () => icon(<path d="M6 6l12 12M18 6 6 18" />, 3.4);

export const OkIcon = () => icon(<path d="m4.5 12.5 5 5L19.5 7" />, 3.4);

/** Puerta con una flecha hacia fuera. */
export const ExitIcon = () =>
  icon(
    <>
      <path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4" />
      <path d="M10 12h10M16 8l4 4-4 4" />
    </>,
    2.2,
  );
