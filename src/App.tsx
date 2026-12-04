import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { CategoryHub } from './components/CategoryHub';
import { HigherLowerGame } from './components/HigherLowerGame';
import { isCategoryId, prefetchSkinsData } from './lib/categories';
import { prefetchGameDatasets } from './lib/datasets';
import { isKnowledgeGameId } from './lib/hubCatalog';
import { playClickSound } from './lib/sound';
import {
  loadHighScores,
  loadMiniScores,
  loadMusicEnabled,
  loadSoundEnabled,
  saveHighScore,
  saveMiniScore,
  saveMusicEnabled,
  saveSoundEnabled,
  type HighScoreMap,
  type MiniScoreMap,
} from './lib/storage';
import type { AppRoute, CategoryId, KnowledgeGameId } from './types/game';

const AbilityGuesserGame = lazy(() =>
  import('./components/games/AbilityGuesserGame').then((m) => ({
    default: m.AbilityGuesserGame,
  }))
);
const ZoomedSplashGame = lazy(() =>
  import('./components/games/ZoomedSplashGame').then((m) => ({
    default: m.ZoomedSplashGame,
  }))
);
const ChampionGridGame = lazy(() =>
  import('./components/games/ChampionGridGame').then((m) => ({
    default: m.ChampionGridGame,
  }))
);
const ShopkeeperQuizGame = lazy(() =>
  import('./components/games/ShopkeeperQuizGame').then((m) => ({
    default: m.ShopkeeperQuizGame,
  }))
);
const ImposterKitGame = lazy(() =>
  import('./components/games/ImposterKitGame').then((m) => ({
    default: m.ImposterKitGame,
  }))
);
const RiftStatDuelGame = lazy(() =>
  import('./components/games/RiftStatDuelGame').then((m) => ({
    default: m.RiftStatDuelGame,
  }))
);
const QuoteLoreGame = lazy(() =>
  import('./components/games/QuoteLoreGame').then((m) => ({
    default: m.QuoteLoreGame,
  }))
);
const PartyArenaView = lazy(() =>
  import('./components/party/PartyArenaView').then((m) => ({
    default: m.PartyArenaView,
  }))
);
const ChampionImposterGame = lazy(() =>
  import('./components/party/ChampionImposterGame').then((m) => ({
    default: m.ChampionImposterGame,
  }))
);
const HextechWavelengthGame = lazy(() =>
  import('./components/party/HextechWavelengthGame').then((m) => ({
    default: m.HextechWavelengthGame,
  }))
);
const PrivacyPolicyPage = lazy(() =>
  import('./components/PrivacyPolicyPage').then((m) => ({
    default: m.PrivacyPolicyPage,
  }))
);

function parseRouteFromHash(): AppRoute {
  if (typeof window === 'undefined') return { kind: 'hub' };
  const rawHash = window.location.hash.replace(/^#\/?/, '').trim();
  const pathname = window.location.pathname.replace(/\/+$/, '');
  if (!rawHash && pathname === '/privacy') {
    return { kind: 'privacy' };
  }
  if (!rawHash) return { kind: 'hub' };

  const [pathPart, queryPart] = rawHash.split('?');
  const params = new URLSearchParams(queryPart ?? '');
  const seed = params.get('seed') ?? undefined;

  if (pathPart === 'privacy') {
    return { kind: 'privacy' };
  }

  if (isCategoryId(pathPart)) {
    return { kind: 'higher-lower', categoryId: pathPart };
  }

  if (pathPart.startsWith('game/')) {
    const gameId = pathPart.slice('game/'.length);
    if (isKnowledgeGameId(gameId)) {
      return { kind: 'knowledge', gameId, seed };
    }
  }

  if (pathPart === 'party/local/imposter') {
    return { kind: 'party-local', gameId: 'imposter' };
  }
  if (pathPart === 'party/local/wavelength') {
    return { kind: 'party-local', gameId: 'wavelength' };
  }

  if (pathPart === 'party' || pathPart.startsWith('party/')) {
    const code = pathPart.slice('party/'.length).trim().toUpperCase();
    return { kind: 'party', roomCode: code || undefined };
  }

  return { kind: 'hub' };
}

function LoadingFallback() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#010A13]">
      <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#C89B3C]/30 border-t-[#C89B3C]" />
    </div>
  );
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() => parseRouteFromHash());
  const [highScores, setHighScores] = useState<HighScoreMap>(() => loadHighScores());
  const [miniScores, setMiniScores] = useState<MiniScoreMap>(() => loadMiniScores());
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => loadSoundEnabled());
  const [musicEnabled, setMusicEnabled] = useState<boolean>(() => loadMusicEnabled());

  const pushedInAppRef = useRef(false);

  useEffect(() => {
    const onPopState = () => {
      pushedInAppRef.current = false;
      setRoute(parseRouteFromHash());
    };
    window.addEventListener('popstate', onPopState);
    window.addEventListener('hashchange', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('hashchange', onPopState);
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (win.requestIdleCallback) {
      const id = win.requestIdleCallback(
        () => {
          prefetchSkinsData();
          prefetchGameDatasets();
        },
        { timeout: 2500 }
      );
      return () => win.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(() => {
      prefetchSkinsData();
      prefetchGameDatasets();
    }, 1500);
    return () => window.clearTimeout(timer);
  }, []);

  const navigateHash = useCallback(
    (hash: string, nextRoute: AppRoute) => {
      playClickSound(soundEnabled);
      try {
        window.history.pushState(null, '', hash);
        pushedInAppRef.current = true;
      } catch {
        // Ignore history restrictions in sandboxed iframes
      }
      setRoute(nextRoute);
    },
    [soundEnabled]
  );

  const handleToggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      saveSoundEnabled(next);
      if (next) playClickSound(true);
      return next;
    });
  }, []);

  const handleToggleMusic = useCallback(() => {
    setMusicEnabled((prev) => {
      const next = !prev;
      saveMusicEnabled(next);
      playClickSound(soundEnabled);
      return next;
    });
  }, [soundEnabled]);

  const handleSelectCategory = useCallback(
    (id: CategoryId) => {
      navigateHash(`#${id}`, { kind: 'higher-lower', categoryId: id });
    },
    [navigateHash]
  );

  const handleSelectKnowledgeGame = useCallback(
    (id: KnowledgeGameId) => {
      navigateHash(`#game/${id}`, { kind: 'knowledge', gameId: id });
    },
    [navigateHash]
  );

  const handleOpenParty = useCallback(
    (roomCode?: string) => {
      const clean = roomCode?.trim().toUpperCase();
      navigateHash(clean ? `#party/${clean}` : '#party', {
        kind: 'party',
        roomCode: clean || undefined,
      });
    },
    [navigateHash]
  );

  const handleLaunchLocalParty = useCallback(
    (gameId: 'imposter' | 'wavelength') => {
      navigateHash(`#party/local/${gameId}`, { kind: 'party-local', gameId });
    },
    [navigateHash]
  );

  const handleOpenPrivacy = useCallback(() => {
    navigateHash('#privacy', { kind: 'privacy' });
  }, [navigateHash]);

  const handleScoreUpdate = useCallback(
    (score: number) => {
      if (route.kind !== 'higher-lower') return;
      const cat = route.categoryId;
      setHighScores((prev) => {
        if (score <= (prev[cat] ?? 0)) return prev;
        return saveHighScore(cat, score);
      });
    },
    [route]
  );

  const handleMiniScoreUpdate = useCallback(
    (gameId: KnowledgeGameId, score: number) => {
      setMiniScores((prev) => {
        if (score <= (prev[gameId] ?? 0)) return prev;
        return saveMiniScore(gameId, score);
      });
    },
    []
  );

  const handleBackToMenu = useCallback(() => {
    setRoute({ kind: 'hub' });
    try {
      if (pushedInAppRef.current) {
        pushedInAppRef.current = false;
        window.history.back();
      } else if (window.location.hash || window.location.pathname === '/privacy') {
        const targetPath =
          window.location.pathname === '/privacy' ? '/' : window.location.pathname;
        window.history.replaceState(null, '', targetPath + window.location.search);
      }
    } catch {
      // Ignore
    }
  }, []);

  if (route.kind === 'higher-lower') {
    return (
      <HigherLowerGame
        key={route.categoryId}
        categoryId={route.categoryId}
        bestScore={highScores[route.categoryId] ?? 0}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
        onScoreUpdate={handleScoreUpdate}
        onBackToMenu={handleBackToMenu}
      />
    );
  }

  if (route.kind === 'knowledge') {
    const common = {
      bestScore: miniScores[route.gameId] ?? 0,
      seed: route.seed,
      soundEnabled,
      onToggleSound: handleToggleSound,
      onScoreUpdate: (s: number) => handleMiniScoreUpdate(route.gameId, s),
      onBackToMenu: handleBackToMenu,
    };

    return (
      <Suspense fallback={<LoadingFallback />}>
        {route.gameId === 'ability' && <AbilityGuesserGame {...common} />}
        {route.gameId === 'zoom' && <ZoomedSplashGame {...common} />}
        {route.gameId === 'grid' && <ChampionGridGame {...common} />}
        {route.gameId === 'shopkeeper' && <ShopkeeperQuizGame {...common} />}
        {route.gameId === 'imposter-kit' && <ImposterKitGame {...common} />}
        {route.gameId === 'stat-duel' && <RiftStatDuelGame {...common} />}
        {route.gameId === 'lore-quote' && <QuoteLoreGame {...common} />}
      </Suspense>
    );
  }

  if (route.kind === 'party') {
    return (
      <Suspense fallback={<LoadingFallback />}>
        <PartyArenaView
          initialRoomCode={route.roomCode}
          soundEnabled={soundEnabled}
          onToggleSound={handleToggleSound}
          musicEnabled={musicEnabled}
          onToggleMusic={handleToggleMusic}
          onBackToMenu={handleBackToMenu}
          onLaunchLocal={handleLaunchLocalParty}
        />
      </Suspense>
    );
  }

  if (route.kind === 'party-local') {
    return (
      <Suspense fallback={<LoadingFallback />}>
        {route.gameId === 'imposter' ? (
          <ChampionImposterGame
            mode="local"
            soundEnabled={soundEnabled}
            onToggleSound={handleToggleSound}
            musicEnabled={musicEnabled}
            onToggleMusic={handleToggleMusic}
            onBackToMenu={handleBackToMenu}
          />
        ) : (
          <HextechWavelengthGame
            mode="local"
            soundEnabled={soundEnabled}
            onToggleSound={handleToggleSound}
            musicEnabled={musicEnabled}
            onToggleMusic={handleToggleMusic}
            onBackToMenu={handleBackToMenu}
          />
        )}
      </Suspense>
    );
  }

  if (route.kind === 'privacy') {
    return (
      <Suspense fallback={<LoadingFallback />}>
        <PrivacyPolicyPage onBackToMenu={handleBackToMenu} />
      </Suspense>
    );
  }

  return (
    <CategoryHub
      highScores={highScores}
      miniScores={miniScores}
      soundEnabled={soundEnabled}
      onToggleSound={handleToggleSound}
      onSelectCategory={handleSelectCategory}
      onSelectKnowledgeGame={handleSelectKnowledgeGame}
      onOpenParty={handleOpenParty}
      onLaunchLocalParty={handleLaunchLocalParty}
      onOpenPrivacy={handleOpenPrivacy}
    />
  );
}
