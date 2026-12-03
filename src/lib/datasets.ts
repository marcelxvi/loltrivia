import championsRaw from '../data/champions.json';
import type {
  ChampionDetailRecord,
  ChampionRecord,
  ItemRecord,
  SkinRecord,
} from '../types/game';

export const CHAMPIONS = championsRaw as ChampionRecord[];

const CHAMPIONS_BY_ID = new Map<string, ChampionRecord>(
  CHAMPIONS.map((c) => [c.id, c])
);

export function getChampionById(id: string): ChampionRecord | undefined {
  return CHAMPIONS_BY_ID.get(id);
}

let detailsPromise: Promise<Record<string, ChampionDetailRecord>> | null = null;
let itemsPromise: Promise<ItemRecord[]> | null = null;
let skinsPromise: Promise<SkinRecord[]> | null = null;

export function loadChampionDetails(): Promise<Record<string, ChampionDetailRecord>> {
  if (!detailsPromise) {
    detailsPromise = import('../data/champion-details.json').then(
      (mod) => mod.default as Record<string, ChampionDetailRecord>
    );
  }
  return detailsPromise;
}

export function loadItems(): Promise<ItemRecord[]> {
  if (!itemsPromise) {
    itemsPromise = import('../data/items.json').then((mod) => mod.default as ItemRecord[]);
  }
  return itemsPromise;
}

export function loadSkins(): Promise<SkinRecord[]> {
  if (!skinsPromise) {
    skinsPromise = import('../data/skins.json').then((mod) => mod.default as SkinRecord[]);
  }
  return skinsPromise;
}

export function prefetchGameDatasets(): void {
  void loadChampionDetails();
  void loadItems();
  void loadSkins();
}
