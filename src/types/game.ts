export type CategoryId =
  | 'champ-release'
  | 'skin-release'
  | 'skin-cost'
  | 'winrate'
  | 'banrate';

export type GuessDirection = 'higher' | 'lower';

export type RoundPhase = 'idle' | 'revealing' | 'correct' | 'wrong' | 'sliding';

export interface ChampionRecord {
  id: string;
  name: string;
  title: string;
  releaseDate: string;
  role: string;
  winRate: number;
  peakBanRate: number;
  banEra: string;
}

export interface SkinRecord {
  id: string;
  champId: string;
  champName: string;
  skinNum: number;
  name: string;
  releaseDate: string | null;
  cost: number | null;
  set: string | null;
}

export interface TriviaItem {
  id: string;
  champId: string;
  skinNum: number;
  title: string;
  subtitle: string;
  badge?: string;
  value: number;
  displayValue: string;
  /** Revealed only after the value is shown (e.g. ban rate era or skin tier) */
  revealNote?: string;
}

export interface CategoryMeta {
  id: CategoryId;
  name: string;
  shortName: string;
  tagline: string;
  description: string;
  accentFrom: string;
  accentTo: string;
  badgeText: string;
  heroChampId: string;
  heroSkinNum: number;
  promptPrefix: string;
  higherLabel: string;
  lowerLabel: string;
  higherSublabel: string;
  lowerSublabel: string;
  statLabel: string;
  poolSize: number;
  formatAnimatedValue: (value: number) => string;
}

export interface RunHistoryEntry {
  item: TriviaItem;
  guessedCorrectly: boolean;
}
