import { useEffect, useState } from 'react';
import type { CategoryMeta } from '../types/game';

interface AnimatedValueProps {
  category: CategoryMeta;
  targetValue: number;
  finalDisplay: string;
  anchorValue: number;
  durationMs?: number;
  onComplete?: () => void;
}

export function AnimatedValue({
  category,
  targetValue,
  finalDisplay,
  anchorValue,
  durationMs = 640,
  onComplete,
}: AnimatedValueProps) {
  const [displayText, setDisplayText] = useState<string>(() => {
    const startVal = getStartValue(category.id, anchorValue, targetValue);
    return category.formatAnimatedValue(startVal);
  });

  useEffect(() => {
    let rafId = 0;
    const startTime = performance.now();
    const startVal = getStartValue(category.id, anchorValue, targetValue);
    const delta = targetValue - startVal;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / durationMs, 1);
      // Cubic ease-out
      const eased = 1 - Math.pow(1 - progress, 3);

      if (progress >= 1) {
        setDisplayText(finalDisplay);
        onComplete?.();
        return;
      }

      const current = startVal + delta * eased;
      setDisplayText(category.formatAnimatedValue(current));
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [category, targetValue, finalDisplay, anchorValue, durationMs, onComplete]);

  return <span className="tabular-nums">{displayText}</span>;
}

function getStartValue(
  categoryId: CategoryMeta['id'],
  anchorValue: number,
  targetValue: number
): number {
  if (categoryId === 'champ-release' || categoryId === 'skin-release') {
    // Roll smoothly from the left card's date toward the target date
    return anchorValue;
  }
  if (categoryId === 'winrate') {
    return Math.max(40, Math.min(anchorValue, targetValue) - 4);
  }
  return 0;
}
