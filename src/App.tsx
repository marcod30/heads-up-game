import { lazy, Suspense, useEffect, useState } from 'react';
import { AdivinaApp } from './AdivinaApp';
import { GameMenu, type GameId } from './components/GameMenu';
import { UpdateBanner } from './components/UpdateBanner';
import { readRoomCodeFromUrl, rememberedRoom } from './caraacara/net/roomLink';
import { checkForUpdate, rememberedGame, rememberGame } from './lib/update';

// Cara a Cara va en un archivo aparte para no engordar la carga inicial de ¡Adivina!
const loadCara = () => import('./caraacara/CaraApp');
const CaraApp = lazy(loadCara);

export default function App() {
  // Se entra siempre en ¡Adivina!, salvo si se llega con un enlace para unirse a una sala
  // o si se ha recargado la página estando en Cara a Cara (por ejemplo, al actualizarse la app).
  const [joinCode] = useState(readRoomCodeFromUrl);
  const [resumeCode] = useState(rememberedRoom);
  const [game, setGame] = useState<GameId>(joinCode || resumeCode || rememberedGame() === 'cara' ? 'cara' : 'adivina');

  // Lo descargamos igualmente al rato para que el service worker lo guarde y funcione sin conexión.
  useEffect(() => {
    const id = setTimeout(() => void loadCara().catch(() => {}), 4000);
    return () => clearTimeout(id);
  }, []);

  // Una app abierta no se actualiza sola: se mira si hay versión nueva al abrirla, al volver a ella y al cambiar de juego.
  useEffect(() => {
    rememberGame(game);
    void checkForUpdate();
  }, [game]);
  useEffect(() => {
    const onVisible = () => void (document.visibilityState === 'visible' && checkForUpdate());
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  const menu = <GameMenu current={game} onChange={setGame} />;

  return (
    <>
      <UpdateBanner />
      {game === 'cara' ? (
        <Suspense fallback={<main className="screen loading-screen">Cargando…</main>}>
          <CaraApp menu={menu} initialJoinCode={joinCode} resumeCode={joinCode ? null : resumeCode} />
        </Suspense>
      ) : (
        <AdivinaApp menu={menu} />
      )}
    </>
  );
}
