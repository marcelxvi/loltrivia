import type { ItemRecord, ItemTier } from '../../types/game';
import { pickSeeded, shuffleSeeded } from '../rng';
import type { CellMatch } from './grid';

export type ShopkeeperSubMode = 'gold' | 'recipe' | 'itemdle';

export interface GoldQuizQuestion {
  item: ItemRecord;
  choices: number[];
}

export interface RecipeQuizQuestion {
  completedItem: ItemRecord;
  knownComponents: ItemRecord[];
  missingComponent: ItemRecord;
  options: ItemRecord[];
}

export interface ItemdleEvaluation {
  guess: ItemRecord;
  isCorrect: boolean;
  tierMatch: CellMatch;
  goldDirection: 'exact' | 'higher' | 'lower';
  statsMatch: CellMatch;
  componentCountDirection: 'exact' | 'higher' | 'lower';
}

export function createGoldQuizQuestion(
  items: readonly ItemRecord[],
  usedIds: Set<string>,
  rng: () => number = Math.random
): GoldQuizQuestion {
  const pool = items.filter(
    (it) =>
      (it.tier === 'Legendary' || it.tier === 'Epic' || it.tier === 'Boots') &&
      it.goldTotal >= 700
  );
  const fresh = pool.filter((it) => !usedIds.has(it.id));
  const item = pickSeeded(fresh.length > 0 ? fresh : pool, rng);

  const offsets = shuffleSeeded([-400, -300, -200, -100, 100, 200, 300, 400], rng);
  const choiceSet = new Set<number>([item.goldTotal]);
  for (const off of offsets) {
    if (choiceSet.size >= 4) break;
    const candidate = item.goldTotal + off;
    if (candidate >= 300) choiceSet.add(candidate);
  }
  while (choiceSet.size < 4) {
    choiceSet.add(item.goldTotal + choiceSet.size * 150);
  }

  return {
    item,
    choices: Array.from(choiceSet).sort((a, b) => a - b),
  };
}

export function createRecipeQuizQuestion(
  items: readonly ItemRecord[],
  usedIds: Set<string>,
  rng: () => number = Math.random
): RecipeQuizQuestion {
  const byId = new Map(items.map((it) => [it.id, it]));
  const eligible = items.filter(
    (it) =>
      (it.tier === 'Legendary' || it.tier === 'Epic') &&
      it.from.length >= 2 &&
      it.from.every((fid) => byId.has(fid))
  );
  const fresh = eligible.filter((it) => !usedIds.has(it.id));
  const completedItem = pickSeeded(fresh.length > 0 ? fresh : eligible, rng);

  const components = completedItem.from.map((fid) => byId.get(fid)!);
  const missingIdx = Math.floor(rng() * components.length);
  const missingComponent = components[missingIdx];
  const knownComponents = components.filter((_, idx) => idx !== missingIdx);

  // Pick 3 plausible distractor components of same/adjacent tier
  const sameTierPool = items.filter(
    (it) =>
      it.id !== missingComponent.id &&
      it.id !== completedItem.id &&
      it.tier === missingComponent.tier
  );
  const fallbackPool = items.filter(
    (it) =>
      it.id !== missingComponent.id &&
      it.id !== completedItem.id &&
      (it.tier === 'Basic' || it.tier === 'Epic')
  );

  const distractorPool = shuffleSeeded(
    sameTierPool.length >= 3 ? sameTierPool : fallbackPool,
    rng
  );
  const distractors: ItemRecord[] = [];
  const usedNames = new Set([missingComponent.name]);
  for (const cand of distractorPool) {
    if (distractors.length >= 3) break;
    if (!usedNames.has(cand.name)) {
      usedNames.add(cand.name);
      distractors.push(cand);
    }
  }

  return {
    completedItem,
    knownComponents,
    missingComponent,
    options: shuffleSeeded([missingComponent, ...distractors], rng),
  };
}

export function getItemdlePool(items: readonly ItemRecord[]): ItemRecord[] {
  return items.filter(
    (it) =>
      it.tier === 'Legendary' ||
      (it.tier === 'Boots' && it.goldTotal >= 900)
  );
}

const TIER_ORDER: Record<ItemTier, number> = {
  Starter: 0,
  Basic: 1,
  Boots: 2,
  Epic: 3,
  Legendary: 4,
};

export function evaluateItemdleGuess(
  guess: ItemRecord,
  target: ItemRecord
): ItemdleEvaluation {
  const gStats = new Set(guess.statLabels);
  const tStats = new Set(target.statLabels);

  let statsMatch: CellMatch = 'wrong';
  if (
    gStats.size === tStats.size &&
    Array.from(gStats).every((s) => tStats.has(s))
  ) {
    statsMatch = 'exact';
  } else if (Array.from(gStats).some((s) => tStats.has(s))) {
    statsMatch = 'partial';
  }

  const tierMatch: CellMatch =
    guess.tier === target.tier
      ? 'exact'
      : Math.abs(TIER_ORDER[guess.tier] - TIER_ORDER[target.tier]) === 1
        ? 'partial'
        : 'wrong';

  const goldDirection =
    target.goldTotal > guess.goldTotal
      ? 'higher'
      : target.goldTotal < guess.goldTotal
        ? 'lower'
        : 'exact';

  const componentCountDirection =
    target.from.length > guess.from.length
      ? 'higher'
      : target.from.length < guess.from.length
        ? 'lower'
        : 'exact';

  return {
    guess,
    isCorrect: guess.id === target.id,
    tierMatch,
    goldDirection,
    statsMatch,
    componentCountDirection,
  };
}
