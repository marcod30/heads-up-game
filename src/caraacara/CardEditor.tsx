import { useEffect, useRef, useState, type FormEvent } from 'react';
import { cleanAnswer, MAX_ANSWER_LENGTH, type DraftCard } from './customCategories';
import { CardImage } from './media';
import type { Level } from './types';

export const LEVELS: { level: Level; label: string }[] = [
  { level: 1, label: 'Fácil' },
  { level: 2, label: 'Media' },
  { level: 3, label: 'Difícil' },
];

/** Parte de la pantalla que deja libre el teclado del móvil. */
function useVisibleArea() {
  const read = () => {
    const v = window.visualViewport;
    return { top: v?.offsetTop ?? 0, height: v?.height ?? window.innerHeight };
  };
  const [area, setArea] = useState(read);
  useEffect(() => {
    const v = window.visualViewport;
    const update = () => setArea(read());
    v?.addEventListener('resize', update);
    v?.addEventListener('scroll', update);
    return () => {
      v?.removeEventListener('resize', update);
      v?.removeEventListener('scroll', update);
    };
  }, []);
  return area;
}

interface Props {
  /** Cartas que se van a repasar, en orden. */
  queue: string[];
  cards: DraftCard[];
  onChange: (id: string, patch: Partial<DraftCard>) => void;
  onRemove: (id: string) => void;
  onClose: () => void;
}

/** Repaso foto a foto: se escribe la respuesta y, al tocar la dificultad, pasa a la siguiente. */
export function CardEditor({ queue, cards, onChange, onRemove, onClose }: Props) {
  const [pos, setPos] = useState(0);
  const [error, setError] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const area = useVisibleArea();
  const card = cards.find((c) => c.id === queue[pos]);

  useEffect(() => {
    // Sin esto, la lista de debajo se movería al arrastrar.
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
    };
  }, []);

  if (!card) return null;

  const go = (to: number) => {
    setError('');
    if (to >= queue.length) return onClose();
    setPos(to);
    // Dentro del toque, para que el teclado siga abierto.
    input.current?.focus();
  };

  const missingAnswer = () => {
    setError('Escribe la respuesta.');
    input.current?.focus();
  };

  const pick = (level: Level) => {
    onChange(card.id, { level });
    if (cleanAnswer(card.answer)) go(pos + 1);
    else missingAnswer();
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!cleanAnswer(card.answer)) missingAnswer();
    else if (!card.level) setError('Elige la dificultad.');
    else go(pos + 1);
  };

  const remove = () => {
    // La cola no cambia: la carta borrada queda atrás.
    go(pos + 1);
    onRemove(card.id);
  };

  const last = pos === queue.length - 1;

  return (
    <div
      className="card-editor"
      role="dialog"
      aria-modal="true"
      aria-label={`Imagen ${pos + 1} de ${queue.length}`}
      style={{ top: area.top, height: area.height }}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
    >
      <div className="card-editor__head">
        <button type="button" className="mini-btn" onClick={onClose}>
          {queue.length > 1 ? 'Seguir luego' : 'Cerrar'}
        </button>
        <span className="card-editor__count">
          {pos + 1} de {queue.length}
        </span>
        <button type="button" className="mini-btn" onClick={remove}>
          🗑️ Quitar
        </button>
      </div>
      <div className="sync__bar" aria-hidden>
        <span style={{ width: `${(pos / queue.length) * 100}%` }} />
      </div>

      <div className="card-editor__photo">
        <CardImage key={card.id} card={card} />
      </div>

      <form className="card-editor__form" onSubmit={submit}>
        <div className="card-editor__answer">
          <input
            ref={input}
            autoFocus
            className={`text-input ${error && !cleanAnswer(card.answer) ? 'text-input--error' : ''}`}
            value={card.answer}
            maxLength={MAX_ANSWER_LENGTH}
            placeholder="¿Qué es?"
            aria-label="Respuesta"
            autoComplete="off"
            enterKeyHint="next"
            onChange={(e) => {
              setError('');
              onChange(card.id, { answer: e.target.value });
            }}
          />
          <span className="card-editor__chars" aria-hidden>
            {card.answer.length}/{MAX_ANSWER_LENGTH}
          </span>
        </div>
        <p className={error ? 'field-error' : 'hint'} role={error ? 'alert' : undefined}>
          {error || (last ? 'Toca la dificultad para terminar.' : 'Toca la dificultad para pasar a la siguiente.')}
        </p>
        <div className="level-row" role="group" aria-label="Dificultad">
          {LEVELS.map(({ level, label }) => (
            <button
              key={level}
              type="button"
              className={`level-btn level--${level} ${card.level === level ? 'level-btn--on' : ''}`}
              aria-pressed={card.level === level}
              // Que el toque no le quite el foco a la respuesta (se cerraría el teclado en cada foto).
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(level)}
            >
              {label}
            </button>
          ))}
        </div>
        {pos > 0 && cards.some((c) => c.id === queue[pos - 1]) && (
          <button type="button" className="link-btn" onClick={() => go(pos - 1)}>
            ← Volver a la anterior
          </button>
        )}
      </form>
    </div>
  );
}
