import championsRaw from '../src/data/champions.json';
import championDetailsRaw from '../src/data/champion-details.json';
import itemsRaw from '../src/data/items.json';
import { WAVELENGTH_PROMPTS, type WavelengthPrompt } from '../src/data/wavelengthPrompts';
import type { ChampionDetailRecord, ChampionRecord, ItemRecord } from '../src/types/game';

export const SERVER_CHAMPIONS = championsRaw as ChampionRecord[];
export const SERVER_CHAMPIONS_BY_ID = new Map<string, ChampionRecord>(
  SERVER_CHAMPIONS.map((c) => [c.id, c])
);

export const SERVER_CHAMPION_DETAILS = championDetailsRaw as Record<
  string,
  ChampionDetailRecord
>;

export const SERVER_ITEMS = itemsRaw as ItemRecord[];

export const SERVER_WAVELENGTH_PROMPTS: readonly WavelengthPrompt[] = WAVELENGTH_PROMPTS;

export function buildSketchWordPool(
  bank: 'mixed' | 'champions' | 'items' | 'abilities'
): string[] {
  const champWords = SERVER_CHAMPIONS.map((c) => c.name);
  const itemWords = SERVER_ITEMS.filter(
    (it) => it.tier === 'Legendary' || it.tier === 'Boots'
  ).map((it) => it.name);
  const abilityWords: string[] = [];
  for (const d of Object.values(SERVER_CHAMPION_DETAILS)) {
    for (const sp of d.spells) {
      if (sp.name && sp.name.length >= 4 && sp.name.length <= 24) {
        abilityWords.push(sp.name);
      }
    }
  }

  if (bank === 'champions') return champWords;
  if (bank === 'items') return itemWords;
  if (bank === 'abilities') return abilityWords;
  return [...champWords, ...itemWords.slice(0, 60)];
}
