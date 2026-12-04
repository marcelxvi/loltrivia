export type CategoryId =
  | 'champ-release'
  | 'skin-release'
  | 'skin-cost'
  | 'winrate'
  | 'banrate';

export type KnowledgeGameId =
  | 'ability'
  | 'zoom'
  | 'grid'
  | 'shopkeeper'
  | 'imposter-kit'
  | 'stat-duel'
  | 'lore-quote';

export type PartyGameId =
  | 'imposter'
  | 'wavelength'
  | 'speed-buzzer'
  | 'rift-sketch';

export type GuessDirection = 'higher' | 'lower';

export type RoundPhase = 'idle' | 'revealing' | 'correct' | 'wrong' | 'sliding';

export type RangeType = 'Melee' | 'Ranged' | 'Mixed';

export interface ChampionRecord {
  id: string;
  key: number;
  name: string;
  title: string;
  releaseDate: string;
  role: string;
  positions: string[];
  region: string;
  resource: string;
  rangeType: RangeType;
  tags: string[];
  winRate: number;
  peakBanRate: number;
  banEra: string;
}

export interface ChampionPassive {
  name: string;
  description: string;
  image: string;
}

export interface ChampionSpell {
  key: 'Q' | 'W' | 'E' | 'R';
  id: string;
  name: string;
  description: string;
  cooldown: number;
  image: string;
}

export interface ChampionStats {
  hp: number;
  mp: number;
  movespeed: number;
  armor: number;
  spellblock: number;
  attackrange: number;
  attackdamage: number;
  attackspeed: number;
}

export interface ChampionDetailRecord {
  id: string;
  key: number;
  passive: ChampionPassive;
  spells: ChampionSpell[];
  stats: ChampionStats;
  lore: string;
}

export type ItemTier = 'Boots' | 'Starter' | 'Basic' | 'Epic' | 'Legendary';

export interface ItemRecord {
  id: string;
  name: string;
  goldTotal: number;
  goldBase: number;
  from: string[];
  into: string[];
  tier: ItemTier;
  statLabels: string[];
  plaintext: string;
  image: string;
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

export type AppRoute =
  | { kind: 'hub' }
  | { kind: 'higher-lower'; categoryId: CategoryId }
  | { kind: 'knowledge'; gameId: KnowledgeGameId; seed?: string }
  | { kind: 'party'; roomCode?: string }
  | { kind: 'party-local'; gameId: 'imposter' | 'wavelength' }
  | { kind: 'privacy' };
