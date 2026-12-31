import { useEffect, useState, type ReactNode } from 'react';
import { unlockAudio } from '../lib/sound';
import { Switch } from '../components/Switch';
import { BottomNav, GearIcon, PlayIcon, PlusIcon, type NavItem } from '../components/BottomNav';
import { VersionInfo } from '../components/UpdateBanner';
import { useHoldUpdate } from '../lib/update';
import { BackupSettings } from '../components/BackupSettings';
import { useCategories, useOnline } from './hooks';
import { loadCaraSettings, loadName, saveCaraSettings, saveName } from './settings';
import { ClockSlider, Section } from './ui';
import { buildCaraBackup, prepareCaraRestore } from './backup';
import { CreateCategory } from './CreateCategory';
import { dropUnusedPhotos, loadOwnCategories, type KeptCategory } from './customCategories';
import { LocalGame } from './LocalGame';
import { HostRoom, JoinRoom } from './OnlineRoom';
import { isValidCode, normalizeCode, rememberRoom } from './net/roomLink';
import type { CaraSettings } from './types';
import './caraacara.css';

type View = { k: 'home' } | { k: 'create' } | { k: 'settings' } | { k: 'local' } | { k: 'host' } | { k: 'join'; code: string };
type CaraTab = 'play' | 'create' | 'settings';

const NAV: NavItem<CaraTab>[] = [
  { tab: 'play', label: 'Jugar', icon: <PlayIcon /> },
  { tab: 'create', label: 'Crear', icon: <PlusIcon /> },
  { tab: 'settings', label: 'Ajustes', icon: <GearIcon /> },
];

interface Props {
  menu: ReactNode;
  initialJoinCode: string | null;
  /** Sala en la que estaba este móvil antes de recargar la página. */
  resumeCode: string | null;
}

export default function CaraApp({ menu, initialJoinCode, resumeCode }: Props) {
  const [settings, setSettings] = useState<CaraSettings>(loadCaraSettings);
  const [name, setName] = useState(loadName);
  const [code, setCode] = useState(initialJoinCode ?? '');
  const [view, setView] = useState<View>(() =>
    resumeCode && loadName().trim() ? { k: 'join', code: resumeCode } : { k: 'home' },
  );
  const [nameError, setNameError] = useState(false);
  const online = useOnline();
  const ownCount = useCategories().filter((c) => c.custom).length;

  const [kept, setKept] = useState<KeptCategory[]>([]);

  useEffect(() => {
    void loadOwnCategories();
    // Fotos de una sala que se cerró sin salir. Si se está volviendo a ella, aún hacen falta.
    if (!resumeCode) void dropUnusedPhotos();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Solo se actualiza sola en la portada sin un código escrito. Dentro de una sala lo decide OnlineRoom.
  const inRoom = view.k === 'host' || view.k === 'join';
  useHoldUpdate(view.k === 'local' ? 'hide' : !inRoom && (view.k !== 'home' || code) ? 'ask' : null);

  const updateSettings = (patch: Partial<CaraSettings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    saveCaraSettings(next);
  };

  const needName = () => {
    if (name.trim()) {
      saveName(name);
      return false;
    }
    setNameError(true);
    document.getElementById('cara-name')?.focus();
    return true;
  };

  const home = () => {
    rememberRoom(null);
    setKept([]);
    setView({ k: 'home' });
  };

  if (view.k === 'local') return <LocalGame settings={settings} onExit={home} />;
  if (view.k === 'host') return <HostRoom name={name.trim()} settings={settings} onExit={home} />;
  if (view.k === 'join') {
    return <JoinRoom code={view.code} name={name.trim()} settings={settings} onExit={home} onKept={setKept} />;
  }

  // La barra va siempre en el mismo sitio del árbol: si cada pestaña pintara la suya, React la
  // volvería a crear al cambiar y no se verían sus animaciones.
  const withNav = (screen: ReactNode) => (
    <>
      {screen}
      <BottomNav<CaraTab>
        items={NAV}
        active={view.k === 'settings' || view.k === 'create' ? view.k : 'play'}
        onChange={(t) => {
          setKept([]);
          setView({ k: t === 'play' ? 'home' : t });
        }}
      />
      {menu}
    </>
  );

  if (view.k === 'create') {
    return withNav(<CreateCategory />);
  }

  if (view.k === 'settings') {
    return withNav(
      <main key="settings" className="screen settings-screen with-nav">
        <h1 className="page-title">Ajustes</h1>
        <Section title="Partida">
          <ClockSlider id="cara-clock" value={settings.clockSec} onChange={(clockSec) => updateSettings({ clockSec })} />
          <p className="hint">En red, es el tiempo con el que empiezan las salas que crees (se puede cambiar en la sala).</p>
        </Section>
        <Section title="Imágenes en red">
          <Switch
            id="cara-sync"
            label="Sincronizar antes de cada duelo"
            description="El duelo no empieza hasta que todos los móviles tienen sus imágenes. Si no, se van enviando durante la partida."
            checked={settings.syncPhotos}
            onChange={(syncPhotos) => updateSettings({ syncPhotos })}
          />
          <p className="hint">Se aplica a las salas que crees tú.</p>
        </Section>
        <Section title="Categorías de otros">
          <Switch
            id="cara-keep"
            label="Conservar las que juegues"
            description="Al salir de la sala de otro, se guardan entre las tuyas sus categorías que hayáis jugado y no tengas. Si no, se borran."
            checked={settings.keepPlayed}
            onChange={(keepPlayed) => updateSettings({ keepPlayed })}
          />
        </Section>
        <Section title="Audio">
          <Switch
            id="cara-music"
            label="Música en los duelos"
            checked={settings.music}
            onChange={(music) => updateSettings({ music })}
          />
          <Switch id="cara-sound" label="Sonidos" checked={settings.sound} onChange={(sound) => updateSettings({ sound })} />
        </Section>
        <BackupSettings
          game="cara"
          count={ownCount}
          contents="con las fotos, las respuestas y las dificultades"
          build={buildCaraBackup}
          prepare={prepareCaraRestore}
        />
        <VersionInfo />
      </main>,
    );
  }

  const validCode = isValidCode(code);

  return withNav(
    <main key="home" className="screen cara-home with-nav">
      <header className="home__header">
        <h1 className="logo cara-logo">
          Cara <span>a</span> Cara
        </h1>
        <p className="tagline">Duelos de imágenes contrarreloj. ¡Que no se te pare el corazón… ni el reloj!</p>
      </header>

      {kept.length > 0 && (
        <p className="notice notice--ok" role="status">
          Se ha guardado en tus categorías:{' '}
          {kept.map((k) => `«${k.name}»${k.cards < k.total ? ` (${k.cards} de ${k.total} imágenes)` : ''}`).join(', ')}.
        </p>
      )}

      <Section title="Jugar">
        <button
          className="mode-card"
          onClick={() => {
            unlockAudio();
            setView({ k: 'local' });
          }}
        >
          <span className="mode-card__emoji" aria-hidden>
            📱
          </span>
          <span className="mode-card__text">
            <span className="mode-card__name">En este móvil</span>
            <span className="mode-card__desc">Dos jugadores frente a frente con un solo móvil. Funciona sin internet.</span>
          </span>
        </button>

        <div className={`online-box ${online ? '' : 'online-box--off'}`}>
          <label htmlFor="cara-name" className="setting-row__label">
            Tu nombre para jugar en red
          </label>
          <input
            id="cara-name"
            className={`text-input ${nameError && !name.trim() ? 'text-input--error' : ''}`}
            value={name}
            maxLength={20}
            placeholder="Por ejemplo, Lucía"
            autoComplete="nickname"
            onChange={(e) => {
              setName(e.target.value);
              setNameError(false);
            }}
          />
          {nameError && !name.trim() && <span className="field-error">Escribe un nombre para que te reconozcan.</span>}

          <button
            className="mode-card"
            disabled={!online}
            onClick={() => {
              if (needName()) return;
              unlockAudio();
              setView({ k: 'host' });
            }}
          >
            <span className="mode-card__emoji" aria-hidden>
              📡
            </span>
            <span className="mode-card__text">
              <span className="mode-card__name">Crear sala</span>
              <span className="mode-card__desc">Los demás se unen desde su móvil, conectados a la misma Wi-Fi.</span>
            </span>
          </button>

          <form
            className="join-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (!validCode || needName()) return;
              unlockAudio();
              rememberRoom(code);
              setView({ k: 'join', code });
            }}
          >
            <input
              className="text-input join-form__code"
              value={code}
              placeholder="CÓDIGO"
              aria-label="Código de la sala"
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              onChange={(e) => setCode(normalizeCode(e.target.value))}
              disabled={!online}
            />
            <button className="btn-add join-form__go" disabled={!online || !validCode}>
              Unirse
            </button>
          </form>

          {!online && (
            <p className="notice notice--warn">
              Sin conexión solo se puede jugar en este móvil. Para jugar en red, conectaos a la misma Wi-Fi (o comparte
              datos desde un móvil).
            </p>
          )}
        </div>
      </Section>
    </main>,
  );
}
