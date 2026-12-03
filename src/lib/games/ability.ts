import type { ChampionDetailRecord, ChampionRecord } from '../../types/game';
import { getPassiveIconUrl, getSpellIconUrl } from '../ddragon';
import { pickSeeded } from '../rng';

export type AbilitySlot = 'P' | 'Q' | 'W' | 'E' | 'R';

export interface AbilityQuestion {
  champ: ChampionRecord;
  slot: AbilitySlot;
  abilityName: string;
  description: string;
  iconUrl: string;
  rotationDeg: number;
}

export function createAbilityQuestion(
  champions: readonly ChampionRecord[],
  details: Record<string, ChampionDetailRecord>,
  usedKeys: Set<string>,
  rng: () => number = Math.random
): AbilityQuestion {
  const candidates = champions.filter((c) => {
    const d = details[c.id];
    return d && d.passive?.image && d.spells.length === 4;
  });

  const unusedChamps = candidates.filter((c) =>
    (['P', 'Q', 'W', 'E', 'R'] as AbilitySlot[]).some(
      (s) => !usedKeys.has(`${c.id}:${s}`)
    )
  );

  const pool = unusedChamps.length > 0 ? unusedChamps : candidates;
  const champ = pickSeeded(pool, rng);
  const detail = details[champ.id];

  const availableSlots = (['P', 'Q', 'W', 'E', 'R'] as AbilitySlot[]).filter(
    (s) => !usedKeys.has(`${champ.id}:${s}`)
  );
  const slot = pickSeeded(
    availableSlots.length > 0 ? availableSlots : (['P', 'Q', 'W', 'E', 'R'] as AbilitySlot[]),
    rng
  );

  const rotationDeg = pickSeeded([90, 180, 270] as const, rng);

  if (slot === 'P') {
    return {
      champ,
      slot,
      abilityName: detail.passive.name,
      description: detail.passive.description,
      iconUrl: getPassiveIconUrl(detail.passive.image),
      rotationDeg,
    };
  }

  const spell = detail.spells.find((sp) => sp.key === slot) ?? detail.spells[0];
  return {
    champ,
    slot: spell.key,
    abilityName: spell.name,
    description: spell.description,
    iconUrl: getSpellIconUrl(spell.image),
    rotationDeg,
  };
}
