import { useEffect, useState } from 'react';

export type GameId = 'adivina' | 'cara';

const GAMES: { id: GameId; name: string; emoji: string; desc: string }[] = [
  { id: 'adivina', name: '¡Adivina!', emoji: '🎉', desc: 'Móvil en la frente y tus amigos te describen la palabra.' },
  { id: 'cara', name: 'Cara a Cara', emoji: '⏱️', desc: 'Duelos de imágenes contrarreloj, en un móvil o en red.' },
];

interface Props {
  current: GameId;
  onChange: (game: GameId) => void;
}

/** Botón de hamburguesa (arriba a la derecha) con el panel para cambiar de juego. */
export function GameMenu({ current, onChange }: Props) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <>
      <button className="menu-btn" aria-label="Cambiar de juego" aria-expanded={open} onClick={() => setOpen(true)}>
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      </button>
      {open && (
        <div className="drawer" role="dialog" aria-modal="true" aria-label="Juegos" onClick={() => setOpen(false)}>
          <nav className="drawer__panel" onClick={(e) => e.stopPropagation()}>
            <div className="drawer__head">
              <h2>Juegos</h2>
              <button className="drawer__close" aria-label="Cerrar" onClick={() => setOpen(false)}>
                ✕
              </button>
            </div>
            {GAMES.map((g) => (
              <button
                key={g.id}
                className={`drawer__item ${g.id === current ? 'drawer__item--on' : ''}`}
                aria-current={g.id === current ? 'page' : undefined}
                onClick={() => {
                  setOpen(false);
                  onChange(g.id);
                }}
              >
                <span className="drawer__emoji" aria-hidden>
                  {g.emoji}
                </span>
                <span className="drawer__text">
                  <span className="drawer__name">{g.name}</span>
                  <span className="drawer__desc">{g.desc}</span>
                </span>
              </button>
            ))}
          </nav>
        </div>
      )}
    </>
  );
}
