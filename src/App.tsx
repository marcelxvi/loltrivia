import { useCallback, useEffect, useRef, useState } from 'react';
import { CategoryHub } from './components/CategoryHub';
import { HigherLowerGame } from './components/HigherLowerGame';
import { isCategoryId, prefetchSkinsData } from './lib/categories';
import { playClickSound } from './lib/sound';
import {
  loadHighScores,
  loadSoundEnabled,
  saveHighScore,
  saveSoundEnabled,
  type HighScoreMap,
} from './lib/storage';
import type { CategoryId } from './types/game';

function readCategoryFromHash(): CategoryId | null {
  if (typeof window === 'undefined') return null;
  const raw = window.location.hash.replace(/^#\/?/, '').trim();
  return isCategoryId(raw) ? raw : null;
}

export default function App() {
  const [activeCategory, setActiveCategory] = useState<CategoryId | null>(() =>
    readCategoryFromHash()
  );
  const [highScores, setHighScores] = useState<HighScoreMap>(() => loadHighScores());
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => loadSoundEnabled());

  // Tracks whether we pushed a history entry so in-app Back uses history.back() cleanly
  const pushedInAppRef = useRef(false);

  // Sync with phone/browser hardware Back button & swipe-back gestures
  useEffect(() => {
    const onPopState = () => {
      pushedInAppRef.current = false;
      setActiveCategory(readCategoryFromHash());
    };
    window.addEventListener('popstate', onPopState);
    window.addEventListener('hashchange', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('hashchange', onPopState);
    };
  }, []);

  // Lazily warm the skins dataset chunk during browser idle time after first paint
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (win.requestIdleCallback) {
      const id = win.requestIdleCallback(() => prefetchSkinsData(), { timeout: 2500 });
      return () => win.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(prefetchSkinsData, 1500);
    return () => window.clearTimeout(timer);
  }, []);

  const handleToggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      saveSoundEnabled(next);
      if (next) playClickSound(true);
      return next;
    });
  }, []);

  const handleSelectCategory = useCallback(
    (id: CategoryId) => {
      playClickSound(soundEnabled);
      try {
        window.history.pushState({ category: id }, '', `#${id}`);
        pushedInAppRef.current = true;
      } catch {
        // Ignore history restrictions in sandboxed iframes
      }
      setActiveCategory(id);
    },
    [soundEnabled]
  );

  const handleScoreUpdate = useCallback(
    (score: number) => {
      if (!activeCategory) return;
      setHighScores((prev) => {
        if (score <= (prev[activeCategory] ?? 0)) return prev;
        return saveHighScore(activeCategory, score);
      });
    },
    [activeCategory]
  );

  const handleBackToMenu = useCallback(() => {
    setActiveCategory(null);
    try {
      if (pushedInAppRef.current) {
        pushedInAppRef.current = false;
        window.history.back();
      } else if (window.location.hash) {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    } catch {
      // Ignore
    }
  }, []);

  if (activeCategory) {
    return (
      <HigherLowerGame
        key={activeCategory}
        categoryId={activeCategory}
        bestScore={highScores[activeCategory] ?? 0}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
        onScoreUpdate={handleScoreUpdate}
        onBackToMenu={handleBackToMenu}
      />
    );
  }

  return (
    <CategoryHub
      highScores={highScores}
      soundEnabled={soundEnabled}
      onToggleSound={handleToggleSound}
      onSelectCategory={handleSelectCategory}
    />
  );
}
