import type { CategoryId, KnowledgeGameId } from '../types/game';

const HIGH_SCORES_KEY = 'loltrivia_high_scores_v1';
const MINI_SCORES_KEY = 'loltrivia_mini_scores_v1';
const DAILY_GRID_KEY = 'loltrivia_daily_grid_v1';
const SOUND_KEY = 'loltrivia_sound_enabled_v1';
const MUSIC_KEY = 'loltrivia_music_enabled_v1';
const SFX_VOLUME_KEY = 'loltrivia_sfx_volume_v1';
const MUSIC_VOLUME_KEY = 'loltrivia_music_volume_v1';
const PROFILE_KEY = 'loltrivia_player_profile_v1';

function clampUnit(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(1, n));
}

export type HighScoreMap = Partial<Record<CategoryId, number>>;
export type MiniScoreMap = Partial<Record<KnowledgeGameId, number>>;

export interface DailyGridState {
  dateKey: string;
  targetChampId: string;
  guessIds: string[];
  solved: boolean;
}

export interface PlayerProfile {
  nickname: string;
  avatarChampId: string;
}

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

export function loadMiniScores(): MiniScoreMap {
  try {
    const raw = localStorage.getItem(MINI_SCORES_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as MiniScoreMap;
  } catch {
    return {};
  }
}

export function saveMiniScore(gameId: KnowledgeGameId, score: number): MiniScoreMap {
  const scores = loadMiniScores();
  const prev = scores[gameId] ?? 0;
  if (score > prev) {
    scores[gameId] = score;
    try {
      localStorage.setItem(MINI_SCORES_KEY, JSON.stringify(scores));
    } catch {
      // Ignore storage quota errors
    }
  }
  return scores;
}

export function loadDailyGridState(dateKey: string): DailyGridState | null {
  try {
    const raw = localStorage.getItem(DAILY_GRID_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DailyGridState;
    return parsed.dateKey === dateKey ? parsed : null;
  } catch {
    return null;
  }
}

export function saveDailyGridState(state: DailyGridState): void {
  try {
    localStorage.setItem(DAILY_GRID_KEY, JSON.stringify(state));
  } catch {
    // Ignore
  }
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

export function loadMusicEnabled(): boolean {
  try {
    const raw = localStorage.getItem(MUSIC_KEY);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

export function saveMusicEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(MUSIC_KEY, String(enabled));
  } catch {
    // Ignore
  }
}

export function loadSfxVolume(): number {
  try {
    const raw = localStorage.getItem(SFX_VOLUME_KEY);
    if (raw === null) return 0.8;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? clampUnit(parsed) : 0.8;
  } catch {
    return 0.8;
  }
}

export function saveSfxVolume(vol: number): void {
  try {
    localStorage.setItem(SFX_VOLUME_KEY, String(clampUnit(vol)));
  } catch {
    // Ignore
  }
}

export function loadMusicVolume(): number {
  try {
    const raw = localStorage.getItem(MUSIC_VOLUME_KEY);
    if (raw === null) return 0.35;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? clampUnit(parsed) : 0.35;
  } catch {
    return 0.35;
  }
}

export function saveMusicVolume(vol: number): void {
  try {
    localStorage.setItem(MUSIC_VOLUME_KEY, String(clampUnit(vol)));
  } catch {
    // Ignore
  }
}

export function loadPlayerProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
      if (parsed.nickname && parsed.avatarChampId) {
        return {
          nickname: parsed.nickname.slice(0, 18),
          avatarChampId: parsed.avatarChampId,
        };
      }
    }
  } catch {
    // Ignore
  }
  return { nickname: '', avatarChampId: 'Ahri' };
}

export function savePlayerProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(
      PROFILE_KEY,
      JSON.stringify({
        nickname: profile.nickname.trim().slice(0, 18),
        avatarChampId: profile.avatarChampId || 'Ahri',
      })
    );
  } catch {
    // Ignore
  }
}
