import { lazy, Suspense, useEffect, useState } from 'react';
import { AdivinaApp } from './AdivinaApp';
import { GameMenu, type GameId } from './components/GameMenu';
import { readRoomCodeFromUrl, rememberedRoom } from './caraacara/net/roomLink';

// Cara a Cara va en un archivo aparte para no engordar la carga inicial de ¡Adivina!
const loadCara = () => import('./caraacara/CaraApp');
const CaraApp = lazy(loadCara);

export default function App() {
  // Se entra siempre en ¡Adivina!, salvo si se llega con un enlace para unirse a una sala
  // o si se ha recargado la página en mitad de una partida en red.
  const [joinCode] = useState(readRoomCodeFromUrl);
  const [resumeCode] = useState(rememberedRoom);
  const [game, setGame] = useState<GameId>(joinCode || resumeCode ? 'cara' : 'adivina');

  // Lo descargamos igualmente al rato para que el service worker lo guarde y funcione sin conexión.
  useEffect(() => {
    const id = setTimeout(() => void loadCara().catch(() => {}), 4000);
    return () => clearTimeout(id);
  }, []);

  const menu = <GameMenu current={game} onChange={setGame} />;

  if (game === 'cara') {
    return (
      <Suspense fallback={<main className="screen loading-screen">Cargando…</main>}>
        <CaraApp menu={menu} initialJoinCode={joinCode} resumeCode={joinCode ? null : resumeCode} />
      </Suspense>
    );
  }
  return <AdivinaApp menu={menu} />;
}
