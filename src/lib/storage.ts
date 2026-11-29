import type { CategoryId } from '../types/game';

const HIGH_SCORES_KEY = 'loltrivia_high_scores_v1';
const SOUND_KEY = 'loltrivia_sound_enabled_v1';

export type HighScoreMap = Partial<Record<CategoryId, number>>;

export function loadHighScores(): HighScoreMap {
  try {
    const raw = localStorage.getItem(HIGH_SCORES_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as HighScoreMap;
  } catch {
    return {};
  }
}

export function saveHighScore(category: CategoryId, score: number): HighScoreMap {
  const scores = loadHighScores();
  const prev = scores[category] ?? 0;
  if (score > prev) {
    scores[category] = score;
    try {
      localStorage.setItem(HIGH_SCORES_KEY, JSON.stringify(scores));
    } catch {
      // Ignore storage quota errors
    }
  }
  return scores;
}

export function loadSoundEnabled(): boolean {
  try {
    const raw = localStorage.getItem(SOUND_KEY);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

export function saveSoundEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(SOUND_KEY, String(enabled));
  } catch {
    // Ignore
  }
}
