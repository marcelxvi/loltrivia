import championsRaw from '../data/champions.json';
import type {
  CategoryId,
  CategoryMeta,
  ChampionRecord,
  SkinRecord,
  TriviaItem,
} from '../types/game';

const champions = championsRaw as ChampionRecord[];

const DATE_FORMATTER = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});

const MONTH_YEAR_FORMATTER = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

function isValidIsoDate(iso: string | null | undefined): iso is string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  if (iso.startsWith('0000')) return false;
  const ms = Date.parse(`${iso}T00:00:00Z`);
  return Number.isFinite(ms) && ms > Date.UTC(2008, 0, 1);
}

function formatIsoDate(iso: string): string {
  const ms = Date.parse(`${iso}T00:00:00Z`);
  return DATE_FORMATTER.format(new Date(ms));
}

function formatDateFromMs(ms: number): string {
  if (!Number.isFinite(ms)) return '';
  return MONTH_YEAR_FORMATTER.format(new Date(ms));
}

function getRpTierLabel(cost: number): string {
  if (cost >= 2775) return 'Ultimate Tier';
  if (cost === 1820) return 'Legendary Tier';
  if (cost === 1350) return 'Epic Tier';
  if (cost === 975) return 'Standard Tier';
  if (cost === 750) return 'Budget Tier';
  return 'Classic Tier';
}

function capitalizeTitle(title: string): string {
  return title
    .split(' ')
    .map((w) => (w.length > 0 ? w[0].toUpperCase() + w.slice(1) : w))
    .join(' ');
}

interface RawPoolEntry {
  id: string;
  champId: string;
  value: number;
  build: () => TriviaItem;
}

const poolCache = new Map<CategoryId, RawPoolEntry[]>();
let skinsPromise: Promise<SkinRecord[]> | null = null;

function loadSkins(): Promise<SkinRecord[]> {
  if (!skinsPromise) {
    skinsPromise = import('../data/skins.json').then((mod) => mod.default as SkinRecord[]);
  }
  return skinsPromise;
}

/**
 * Triggers a background preload of the skins dataset without blocking initial render.
 */
export function prefetchSkinsData(): void {
  void loadSkins();
}

function buildChampionPool(id: 'champ-release' | 'winrate' | 'banrate'): RawPoolEntry[] {
  if (id === 'champ-release') {
    return champions
      .filter((c) => isValidIsoDate(c.releaseDate))
      .map((c) => {
        const value = Date.parse(`${c.releaseDate}T00:00:00Z`);
        return {
          id: `champ-release:${c.id}`,
          champId: c.id,
          value,
          build: () => ({
            id: `champ-release:${c.id}`,
            champId: c.id,
            skinNum: 0,
            title: c.name,
            subtitle: capitalizeTitle(c.title),
            badge: c.role,
            value,
            displayValue: formatIsoDate(c.releaseDate),
            revealNote: `Released ${c.releaseDate.slice(0, 4)}`,
          }),
        };
      });
  }

  if (id === 'winrate') {
    return champions.map((c) => ({
      id: `winrate:${c.id}`,
      champId: c.id,
      value: c.winRate,
      build: () => ({
        id: `winrate:${c.id}`,
        champId: c.id,
        skinNum: 0,
        title: c.name,
        subtitle: `${c.role} · Patch 16.23`,
        badge: c.role,
        value: c.winRate,
        displayValue: `${c.winRate.toFixed(1)}%`,
        revealNote: 'Emerald+ Solo Queue',
      }),
    }));
  }

  return champions.map((c) => ({
    id: `banrate:${c.id}`,
    champId: c.id,
    value: c.peakBanRate,
    build: () => ({
      id: `banrate:${c.id}`,
      champId: c.id,
      skinNum: 0,
      title: c.name,
      subtitle: capitalizeTitle(c.title),
      badge: c.role,
      value: c.peakBanRate,
      displayValue: `${c.peakBanRate.toFixed(1)}%`,
      revealNote: `Peak · ${c.banEra}`,
    }),
  }));
}

async function buildSkinPool(id: 'skin-release' | 'skin-cost'): Promise<RawPoolEntry[]> {
  const skins = await loadSkins();

  if (id === 'skin-release') {
    return skins
      .filter((s): s is SkinRecord & { releaseDate: string } => isValidIsoDate(s.releaseDate))
      .map((s) => {
        const value = Date.parse(`${s.releaseDate}T00:00:00Z`);
        return {
          id: `skin-release:${s.id}`,
          champId: s.champId,
          value,
          build: () => ({
            id: `skin-release:${s.id}`,
            champId: s.champId,
            skinNum: s.skinNum,
            title: s.name,
            subtitle: s.champName,
            badge: s.set ?? undefined,
            value,
            displayValue: formatIsoDate(s.releaseDate),
            revealNote: s.cost ? `${s.cost.toLocaleString('en-US')} RP` : undefined,
          }),
        };
      });
  }

  return skins
    .filter((s): s is SkinRecord & { cost: number } => typeof s.cost === 'number' && s.cost > 0)
    .map((s) => ({
      id: `skin-cost:${s.id}`,
      champId: s.champId,
      value: s.cost,
      build: () => ({
        id: `skin-cost:${s.id}`,
        champId: s.champId,
        skinNum: s.skinNum,
        title: s.name,
        subtitle: s.champName,
        badge: s.set ?? undefined,
        value: s.cost,
        displayValue: `${s.cost.toLocaleString('en-US')} RP`,
        revealNote: getRpTierLabel(s.cost),
      }),
    }));
}

export function getCachedCategoryPool(id: CategoryId): RawPoolEntry[] | null {
  const cached = poolCache.get(id);
  if (cached) return cached;
  if (id === 'champ-release' || id === 'winrate' || id === 'banrate') {
    const built = buildChampionPool(id);
    poolCache.set(id, built);
    return built;
  }
  return null;
}

export async function ensureCategoryPool(id: CategoryId): Promise<RawPoolEntry[]> {
  const cached = getCachedCategoryPool(id);
  if (cached) return cached;

  const built = await buildSkinPool(id as 'skin-release' | 'skin-cost');
  poolCache.set(id, built);
  return built;
}

export const CATEGORIES: CategoryMeta[] = [
  {
    id: 'champ-release',
    name: 'Champion Release Dates',
    shortName: 'Champ Release',
    tagline: 'Test your Runeterra timeline',
    description:
      'Guess whether the next champion joined the Rift earlier or later across 17+ years of League.',
    accentFrom: '#C89B3C',
    accentTo: '#F0E6D2',
    badgeText: `${champions.length} Champions`,
    heroChampId: 'Jinx',
    heroSkinNum: 0,
    promptPrefix: 'was released',
    higherLabel: 'Newer',
    lowerLabel: 'Older',
    higherSublabel: 'Later Date',
    lowerSublabel: 'Earlier Date',
    statLabel: 'Release Date',
    poolSize: champions.length,
    formatAnimatedValue: (val) => formatDateFromMs(val),
  },
  {
    id: 'skin-release',
    name: 'Skin Release Dates',
    shortName: 'Skin Release',
    tagline: 'From OG recolors to modern mythics',
    description:
      'Compare splash arts from over 1,800 official skins and guess which skin dropped later.',
    accentFrom: '#0AC8B9',
    accentTo: '#38BDF8',
    badgeText: '1,822 Skins',
    heroChampId: 'Ahri',
    heroSkinNum: 15,
    promptPrefix: 'was released',
    higherLabel: 'Newer',
    lowerLabel: 'Older',
    higherSublabel: 'Later Date',
    lowerSublabel: 'Earlier Date',
    statLabel: 'Skin Release',
    poolSize: 1822,
    formatAnimatedValue: (val) => formatDateFromMs(val),
  },
  {
    id: 'skin-cost',
    name: 'Skin Cost (RP)',
    shortName: 'Skin Cost',
    tagline: 'Know your Riot Points pricing',
    description:
      'From 390 RP classics to 3,250 RP Ultimates — judge whether the next skin costs more or less.',
    accentFrom: '#F59E0B',
    accentTo: '#FBBF24',
    badgeText: '1,620 Skins',
    heroChampId: 'Lux',
    heroSkinNum: 7,
    promptPrefix: 'costs',
    higherLabel: 'Higher',
    lowerLabel: 'Lower',
    higherSublabel: 'More RP',
    lowerSublabel: 'Less RP',
    statLabel: 'Store Price',
    poolSize: 1620,
    formatAnimatedValue: (val) => `${Math.round(val).toLocaleString('en-US')} RP`,
  },
  {
    id: 'winrate',
    name: 'Champion Winrate',
    shortName: 'Patch 16.23 WR',
    tagline: 'Current Patch 16.23 Solo Queue',
    description:
      'Who is dominating Emerald+ Solo Queue right now and who is stuck in pro-play jail?',
    accentFrom: '#10B981',
    accentTo: '#34D399',
    badgeText: 'Patch 16.23',
    heroChampId: 'Ahri',
    heroSkinNum: 0,
    promptPrefix: 'has a',
    higherLabel: 'Higher',
    lowerLabel: 'Lower',
    higherSublabel: 'Winrate',
    lowerSublabel: 'Winrate',
    statLabel: 'Patch 16.23 Winrate',
    poolSize: champions.length,
    formatAnimatedValue: (val) => `${val.toFixed(1)}%`,
  },
  {
    id: 'banrate',
    name: 'All-Time Ban Rate',
    shortName: 'All-Time Bans',
    tagline: 'Infamous terrors of Solo Queue',
    description:
      'Compare historical all-time peak solo-queue ban rates — from Kassadin S3 to modern menaces.',
    accentFrom: '#EF4444',
    accentTo: '#F97316',
    badgeText: 'All-Time Peak',
    heroChampId: 'Kassadin',
    heroSkinNum: 0,
    promptPrefix: 'peaked at a',
    higherLabel: 'Higher',
    lowerLabel: 'Lower',
    higherSublabel: 'Peak Ban Rate',
    lowerSublabel: 'Peak Ban Rate',
    statLabel: 'All-Time Peak Ban Rate',
    poolSize: champions.length,
    formatAnimatedValue: (val) => `${val.toFixed(1)}%`,
  },
];

export function isCategoryId(value: string): value is CategoryId {
  return CATEGORIES.some((c) => c.id === value);
}

export function getCategoryMeta(id: CategoryId): CategoryMeta {
  const found = CATEGORIES.find((c) => c.id === id);
  if (!found) {
    throw new Error(`Unknown category: ${id}`);
  }
  return found;
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Tier-balanced picker for Skin Cost so 1350 RP skins don't dominate every turn.
 */
function pickBalancedSkinCost(candidates: RawPoolEntry[]): RawPoolEntry {
  const buckets = new Map<number, RawPoolEntry[]>();
  for (const item of candidates) {
    const bucketKey = item.value <= 520 ? 520 : item.value >= 2775 ? 3250 : item.value;
    const list = buckets.get(bucketKey);
    if (list) list.push(item);
    else buckets.set(bucketKey, [item]);
  }
  const availableKeys = Array.from(buckets.keys());
  const chosenBucket = pickRandom(availableKeys);
  return pickRandom(buckets.get(chosenBucket)!);
}

/**
 * Picks an initial item from a loaded pool.
 */
export function pickInitialItem(categoryId: CategoryId, pool: RawPoolEntry[]): TriviaItem {
  if (categoryId === 'skin-cost') {
    const midPool = pool.filter((item) => item.value >= 750 && item.value <= 1820);
    return pickBalancedSkinCost(midPool.length > 0 ? midPool : pool).build();
  }
  return pickRandom(pool).build();
}

/**
 * Picks a fair, engaging next challenger item from a loaded pool:
 * - Never repeats items already seen in the current run (until pool resets)
 * - Guarantees a strictly different target value (no ambiguous ties)
 * - Avoids back-to-back skins of the same champion
 * - Uses balanced RP tier sampling for skin-cost
 */
export function pickNextChallenger(
  categoryId: CategoryId,
  pool: RawPoolEntry[],
  current: TriviaItem,
  usedIds: Set<string>
): TriviaItem {
  let candidates = pool.filter(
    (item) =>
      !usedIds.has(item.id) &&
      item.value !== current.value &&
      (categoryId === 'skin-release' || categoryId === 'skin-cost'
        ? item.champId !== current.champId
        : true)
  );

  if (candidates.length === 0) {
    candidates = pool.filter((item) => item.id !== current.id && item.value !== current.value);
  }

  if (candidates.length === 0) {
    return pickRandom(pool).build();
  }

  if (categoryId === 'skin-cost') {
    return pickBalancedSkinCost(candidates).build();
  }

  return pickRandom(candidates).build();
}

export type CategoryPool = RawPoolEntry[];
