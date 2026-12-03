import { describe, expect, it } from 'vitest';
import championsRaw from '../src/data/champions.json';
import detailsRaw from '../src/data/champion-details.json';
import itemsRaw from '../src/data/items.json';
import { CHAMPION_QUOTES } from '../src/data/quotes';
import skinsRaw from '../src/data/skins.json';
import { createAbilityQuestion } from '../src/lib/games/ability';
import { evaluateGridGuess, pickDailyGridTarget } from '../src/lib/games/grid';
import {
  createAbilityImposterQuestion,
  createSkinlineImposterQuestion,
} from '../src/lib/games/imposterKit';
import { createLoreQuoteQuestion, redactLore } from '../src/lib/games/loreQuote';
import {
  createGoldQuizQuestion,
  createRecipeQuizQuestion,
  evaluateItemdleGuess,
  getItemdlePool,
} from '../src/lib/games/shopkeeper';
import { createStatDuelRound } from '../src/lib/games/statDuel';
import { ZOOM_SCALES, createZoomQuestion } from '../src/lib/games/zoom';
import { createRng } from '../src/lib/rng';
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

describe('Knowledge Mini-Games Engines', () => {
  it('Ability Guesser generates valid icon URLs and rotations', () => {
    const q = createAbilityQuestion(champions, details, new Set(), createRng('ab-1'));
    expect(['P', 'Q', 'W', 'E', 'R']).toContain(q.slot);
    expect(q.iconUrl).toContain('ddragon.leagueoflegends.com/cdn/');
    expect([90, 180, 270]).toContain(q.rotationDeg);
  });

  it('Zoomed Splash picks safe focal bounds and smooth zoom scale progression', () => {
    const q = createZoomQuestion('skins', champions, skins, new Set(), createRng('zm-1'));
    expect(q.focalX).toBeGreaterThanOrEqual(28);
    expect(q.focalX).toBeLessThanOrEqual(72);
    expect(q.focalY).toBeGreaterThanOrEqual(22);
    expect(q.focalY).toBeLessThanOrEqual(68);
    expect(ZOOM_SCALES[0]).toBeGreaterThan(ZOOM_SCALES[ZOOM_SCALES.length - 1]);
  });

  it('Champion Grid evaluates exact/partial/arrow feedback and deterministic daily picks', () => {
    const d1 = pickDailyGridTarget(champions, '2026-12-03');
    const d2 = pickDailyGridTarget(champions, '2026-12-03');
    expect(d1.id).toBe(d2.id);

    const ahri = champions.find((c) => c.id === 'Ahri')!;
    const jinx = champions.find((c) => c.id === 'Jinx')!;
    const selfEval = evaluateGridGuess(ahri, ahri);
    expect(selfEval.isCorrect).toBe(true);
    expect(selfEval.positionsMatch).toBe('exact');
    expect(selfEval.yearDirection).toBe('exact');

    const crossEval = evaluateGridGuess(ahri, jinx);
    expect(crossEval.isCorrect).toBe(false);
    expect(crossEval.yearDirection).toBe('newer');
  });

  it('Shopkeeper Quiz builds valid Gold, Recipe, and Itemdle rounds', () => {
    const goldQ = createGoldQuizQuestion(items, new Set(), createRng('g-1'));
    expect(goldQ.choices).toHaveLength(4);
    expect(goldQ.choices).toContain(goldQ.item.goldTotal);

    const recipeQ = createRecipeQuizQuestion(items, new Set(), createRng('r-1'));
    expect(recipeQ.options).toHaveLength(4);
    expect(recipeQ.options.some((o) => o.id === recipeQ.missingComponent.id)).toBe(true);

    const pool = getItemdlePool(items);
    const ev = evaluateItemdleGuess(pool[0], pool[0]);
    expect(ev.isCorrect).toBe(true);
    expect(ev.goldDirection).toBe('exact');
  });

  it('Imposter Kit creates 4+1 questions with exactly 1 imposter', () => {
    const abQ = createAbilityImposterQuestion(
      champions,
      details,
      new Set(),
      createRng('ik-1')
    );
    expect(abQ.items).toHaveLength(5);
    expect(abQ.items.filter((i) => i.isImposter)).toHaveLength(1);

    const skinQ = createSkinlineImposterQuestion(
      skins,
      new Set(),
      createRng('ik-2')
    );
    expect(skinQ.items).toHaveLength(5);
    expect(skinQ.items.filter((i) => i.isImposter)).toHaveLength(1);
  });

  it('Rift Stat Duel avoids ties and skips transform ults for ultCooldown', () => {
    const rng = createRng('sd-1');
    for (let i = 0; i < 20; i += 1) {
      const round = createStatDuelRound('ultCooldown', champions, details, rng);
      expect(round.left.value).not.toBe(round.right.value);
      expect(round.left.value).toBeGreaterThanOrEqual(20);
      expect(round.right.value).toBeGreaterThanOrEqual(20);
    }
  });

  it('Quote & Lore Match redacts champion names from official lore', () => {
    const jhin = champions.find((c) => c.id === 'Jhin')!;
    const redacted = redactLore(details[jhin.id].lore, jhin);
    expect(redacted.toLowerCase()).not.toContain('jhin');
    expect(redacted).toContain('[REDACTED]');

    const q = createLoreQuoteQuestion(
      'quote',
      champions,
      details,
      new Set(),
      createRng('lq-1')
    );
    expect(q.kind).toBe('quote');
    expect(q.promptText.length).toBeGreaterThan(0);

    const champIds = new Set(champions.map((c) => c.id));
    for (const entry of CHAMPION_QUOTES) {
      expect(champIds.has(entry.champId)).toBe(true);
      if (entry.hasMatchingVoice !== false) {
        expect(entry.quote).not.toContain('[REDACTED]');
      }
    }
  });

  it('Zoomed Splash uses gradual zoom scales above 1.0 while playing', () => {
    expect(ZOOM_SCALES.length).toBeGreaterThanOrEqual(8);
    expect(ZOOM_SCALES[ZOOM_SCALES.length - 1]).toBeGreaterThan(1.0);
  });
});
