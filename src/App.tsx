import { useCallback, useState } from 'react';
import { CategoryHub } from './components/CategoryHub';
import { HigherLowerGame } from './components/HigherLowerGame';
import { playClickSound } from './lib/sound';
import {
  loadHighScores,
  loadSoundEnabled,
  saveHighScore,
  saveSoundEnabled,
  type HighScoreMap,
} from './lib/storage';
import type { CategoryId } from './types/game';

export default function App() {
  const [activeCategory, setActiveCategory] = useState<CategoryId | null>(null);
  const [highScores, setHighScores] = useState<HighScoreMap>(() => loadHighScores());
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => loadSoundEnabled());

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
