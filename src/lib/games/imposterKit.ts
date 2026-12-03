import type {
  ChampionDetailRecord,
  ChampionRecord,
  SkinRecord,
} from '../../types/game';
import { getPassiveIconUrl, getSpellIconUrl } from '../ddragon';
import { pickSeeded, shuffleSeeded } from '../rng';

export type ImposterKitMode = 'mixed' | 'ability' | 'skinline';

export interface ImposterKitItem {
  id: string;
  kind: 'ability' | 'skin';
  label: string;
  ownerName: string;
  ownerChampId: string;
  skinNum?: number;
  iconUrl?: string;
  setOrSlot: string;
  isImposter: boolean;
}

export interface ImposterKitQuestion {
  mode: 'ability' | 'skinline';
  promptTitle: string;
  groupLabel: string;
  items: ImposterKitItem[];
}

const EXCLUDED_SKIN_SETS = new Set([
  'Legacy',
  'Esports',
  'World Champions',
  'Victorious',
  "Collector's Edition",
  'Day Job',
]);

export function createAbilityImposterQuestion(
  champions: readonly ChampionRecord[],
  details: Record<string, ChampionDetailRecord>,
  usedChampIds: Set<string>,
  rng: () => number = Math.random
): ImposterKitQuestion {
  const valid = champions.filter((c) => {
    const d = details[c.id];
    return d && d.passive?.image && d.spells.length === 4;
  });

  const fresh = valid.filter((c) => !usedChampIds.has(c.id));
  const mainChamp = pickSeeded(fresh.length > 0 ? fresh : valid, rng);
  const mainDetail = details[mainChamp.id];

  const allMainAbilities: ImposterKitItem[] = [
    {
      id: `${mainChamp.id}:P`,
      kind: 'ability',
      label: mainDetail.passive.name,
      ownerName: mainChamp.name,
      ownerChampId: mainChamp.id,
      iconUrl: getPassiveIconUrl(mainDetail.passive.image),
      setOrSlot: 'Passive',
      isImposter: false,
    },
    ...mainDetail.spells.map((sp) => ({
      id: `${mainChamp.id}:${sp.key}`,
      kind: 'ability' as const,
      label: sp.name,
      ownerName: mainChamp.name,
      ownerChampId: mainChamp.id,
      iconUrl: getSpellIconUrl(sp.image),
      setOrSlot: sp.key,
      isImposter: false,
    })),
  ];

  // Pick 4 of the 5 abilities from mainChamp
  const kept = shuffleSeeded(allMainAbilities, rng).slice(0, 4);

  // Pick 1 imposter ability from a different champion (prefer same primary role for challenge)
  const sameRoleOthers = valid.filter(
    (c) => c.id !== mainChamp.id && c.role === mainChamp.role
  );
  const otherChamp = pickSeeded(
    sameRoleOthers.length > 0
      ? sameRoleOthers
      : valid.filter((c) => c.id !== mainChamp.id),
    rng
  );
  const otherDetail = details[otherChamp.id];
  const otherPool: ImposterKitItem[] = [
    {
      id: `${otherChamp.id}:P`,
      kind: 'ability',
      label: otherDetail.passive.name,
      ownerName: otherChamp.name,
      ownerChampId: otherChamp.id,
      iconUrl: getPassiveIconUrl(otherDetail.passive.image),
      setOrSlot: 'Passive',
      isImposter: true,
    },
    ...otherDetail.spells.map((sp) => ({
      id: `${otherChamp.id}:${sp.key}`,
      kind: 'ability' as const,
      label: sp.name,
      ownerName: otherChamp.name,
      ownerChampId: otherChamp.id,
      iconUrl: getSpellIconUrl(sp.image),
      setOrSlot: sp.key,
      isImposter: true,
    })),
  ];

  const imposter = pickSeeded(otherPool, rng);

  return {
    mode: 'ability',
    promptTitle: '4 abilities belong to the same champion. Click the imposter!',
    groupLabel: `${mainChamp.name}'s Kit`,
    items: shuffleSeeded([...kept, imposter], rng),
  };
}

export function createSkinlineImposterQuestion(
  skins: readonly SkinRecord[],
  usedSets: Set<string>,
  rng: () => number = Math.random
): ImposterKitQuestion {
  const bySet = new Map<string, SkinRecord[]>();
  for (const s of skins) {
    if (!s.set || EXCLUDED_SKIN_SETS.has(s.set)) continue;
    const list = bySet.get(s.set);
    if (list) list.push(s);
    else bySet.set(s.set, [s]);
  }

  const eligibleSets = Array.from(bySet.entries()).filter(
    ([, list]) => list.length >= 4
  );
  const freshSets = eligibleSets.filter(([set]) => !usedSets.has(set));
  const [chosenSet, setSkins] = pickSeeded(
    freshSets.length > 0 ? freshSets : eligibleSets,
    rng
  );

  const pickedMain = shuffleSeeded(setSkins, rng).slice(0, 4);
  const usedChamps = new Set(pickedMain.map((s) => s.champId));

  const outsiderPool = skins.filter(
    (s) =>
      s.set &&
      s.set !== chosenSet &&
      !EXCLUDED_SKIN_SETS.has(s.set) &&
      !usedChamps.has(s.champId)
  );
  const outsider = pickSeeded(outsiderPool, rng);

  const items: ImposterKitItem[] = [
    ...pickedMain.map((s) => ({
      id: s.id,
      kind: 'skin' as const,
      label: s.name,
      ownerName: s.champName,
      ownerChampId: s.champId,
      skinNum: s.skinNum,
      setOrSlot: chosenSet,
      isImposter: false,
    })),
    {
      id: outsider.id,
      kind: 'skin',
      label: outsider.name,
      ownerName: outsider.champName,
      ownerChampId: outsider.champId,
      skinNum: outsider.skinNum,
      setOrSlot: outsider.set ?? 'Standalone',
      isImposter: true,
    },
  ];

  return {
    mode: 'skinline',
    promptTitle: '4 skins belong to the same skinline. Spot the imposter!',
    groupLabel: chosenSet,
    items: shuffleSeeded(items, rng),
  };
}
