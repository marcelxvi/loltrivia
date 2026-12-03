import { describe, expect, it } from 'vitest';
import championsRaw from '../src/data/champions.json';
import detailsRaw from '../src/data/champion-details.json';
import itemsRaw from '../src/data/items.json';
import skinsRaw from '../src/data/skins.json';
import { CHAMPION_QUOTES } from '../src/data/quotes';
import type {
  ChampionDetailRecord,
  ChampionRecord,
  ItemRecord,
  SkinRecord,
} from '../src/types/game';

const champions = championsRaw as ChampionRecord[];
const details = detailsRaw as Record<string, ChampionDetailRecord>;
const items = itemsRaw as ItemRecord[];
const skins = skinsRaw as SkinRecord[];

describe('Datasets integrity', () => {
  it('has all 173 champions with complete metadata', () => {
    expect(champions.length).toBe(173);
    for (const c of champions) {
      expect(c.id).toBeTruthy();
      expect(c.region).toBeTruthy();
      expect(c.resource).toBeTruthy();
      expect(['Melee', 'Ranged', 'Mixed']).toContain(c.rangeType);
      expect(c.positions.length).toBeGreaterThan(0);
    }
  });

  it('has matching champion details with passive, 4 spells, stats, and lore', () => {
    for (const c of champions) {
      const d = details[c.id];
      expect(d, `Missing detail for ${c.id}`).toBeDefined();
      expect(d.passive.image).toBeTruthy();
      expect(d.spells).toHaveLength(4);
      expect(d.stats.movespeed).toBeGreaterThan(0);
      expect(d.stats.hp).toBeGreaterThan(0);
      expect(d.lore.length).toBeGreaterThan(20);
    }
  });

  it('has Summoner’s Rift items with valid component recipes', () => {
    expect(items.length).toBeGreaterThanOrEqual(120);
    const idSet = new Set(items.map((i) => i.id));
    for (const item of items) {
      expect(item.goldTotal).toBeGreaterThan(0);
      for (const compId of item.from) {
        expect(idSet.has(compId), `Missing component ${compId} for ${item.name}`).toBe(
          true
        );
      }
    }
  });

  it('has valid champion IDs for every quote and cohesive skinlines >= 4 skins', () => {
    const champIds = new Set(champions.map((c) => c.id));
    for (const q of CHAMPION_QUOTES) {
      expect(champIds.has(q.champId), `Invalid quote champId ${q.champId}`).toBe(
        true
      );
    }

    const sets = new Map<string, number>();
    for (const s of skins) {
      if (s.set && s.set !== 'Legacy') {
        sets.set(s.set, (sets.get(s.set) ?? 0) + 1);
      }
    }
    const largeSets = Array.from(sets.values()).filter((cnt) => cnt >= 4);
    expect(largeSets.length).toBeGreaterThan(50);
  });
});
