import type { ChampionRecord, SkinRecord } from '../../types/game';
import { pickSeeded } from '../rng';

export type ZoomMode = 'champions' | 'skins';

export const ZOOM_SCALES = [4.4, 3.9, 3.4, 2.9, 2.4, 2.0, 1.65, 1.35, 1.15] as const;

export interface ZoomQuestion {
  id: string;
  champ: ChampionRecord;
  skinNum: number;
  subjectTitle: string;
  focalX: number; // percentage 28..72
  focalY: number; // percentage 22..68
}

export function createZoomQuestion(
  mode: ZoomMode,
  champions: readonly ChampionRecord[],
  skins: readonly SkinRecord[],
  usedIds: Set<string>,
  rng: () => number = Math.random
): ZoomQuestion {
  const champMap = new Map(champions.map((c) => [c.id, c]));
  const focalX = Math.round(28 + rng() * 44);
  const focalY = Math.round(22 + rng() * 46);

  if (mode === 'skins' && skins.length > 0) {
    const validSkins = skins.filter((s) => champMap.has(s.champId));
    const fresh = validSkins.filter((s) => !usedIds.has(s.id));
    const chosen = pickSeeded(fresh.length > 0 ? fresh : validSkins, rng);
    const champ = champMap.get(chosen.champId)!;
    return {
      id: chosen.id,
      champ,
      skinNum: chosen.skinNum,
      subjectTitle: chosen.name,
      focalX,
      focalY,
    };
  }

  const freshChamps = champions.filter((c) => !usedIds.has(c.id));
  const chosen = pickSeeded(freshChamps.length > 0 ? freshChamps : champions, rng);
  return {
    id: chosen.id,
    champ: chosen,
    skinNum: 0,
    subjectTitle: `${chosen.name} — ${chosen.title}`,
    focalX,
    focalY,
  };
}
