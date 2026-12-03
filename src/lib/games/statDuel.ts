import type { ChampionDetailRecord, ChampionRecord } from '../../types/game';
import { pickSeeded } from '../rng';

export type StatCategoryKey =
  | 'mixed'
  | 'movespeed'
  | 'attackrange'
  | 'hp'
  | 'attackdamage'
  | 'armor'
  | 'ultCooldown';

export interface StatMeta {
  key: Exclude<StatCategoryKey, 'mixed'>;
  label: string;
  shortLabel: string;
  unit: string;
  prompt: string;
}

export const STAT_METAS: StatMeta[] = [
  {
    key: 'movespeed',
    label: 'Level 1 Move Speed',
    shortLabel: 'Move Speed',
    unit: 'MS',
    prompt: 'has higher Level 1 Move Speed',
  },
  {
    key: 'attackrange',
    label: 'Base Attack Range',
    shortLabel: 'Attack Range',
    unit: 'Range',
    prompt: 'has longer Base Attack Range',
  },
  {
    key: 'hp',
    label: 'Level 1 Base HP',
    shortLabel: 'Base HP',
    unit: 'HP',
    prompt: 'has more Level 1 Base HP',
  },
  {
    key: 'attackdamage',
    label: 'Level 1 Base AD',
    shortLabel: 'Base AD',
    unit: 'AD',
    prompt: 'has higher Level 1 Base AD',
  },
  {
    key: 'armor',
    label: 'Level 1 Base Armor',
    shortLabel: 'Base Armor',
    unit: 'Armor',
    prompt: 'has more Level 1 Base Armor',
  },
  {
    key: 'ultCooldown',
    label: 'Rank 1 Ultimate Cooldown',
    shortLabel: 'Ult Cooldown',
    unit: 's',
    prompt: 'has a longer Rank 1 Ult Cooldown',
  },
];

export interface StatDuelCompetitor {
  champ: ChampionRecord;
  value: number;
  displayValue: string;
  note?: string;
}

export interface StatDuelRound {
  stat: StatMeta;
  left: StatDuelCompetitor;
  right: StatDuelCompetitor;
}

export function extractChampionStat(
  detail: ChampionDetailRecord,
  statKey: Exclude<StatCategoryKey, 'mixed'>
): { value: number; displayValue: string; note?: string } | null {
  if (statKey === 'ultCooldown') {
    const ult = detail.spells.find((sp) => sp.key === 'R');
    if (!ult || ult.cooldown < 20) return null; // Exclude transform/toggle/ammo ults
    return {
      value: ult.cooldown,
      displayValue: `${ult.cooldown}s`,
      note: ult.name,
    };
  }

  const val = detail.stats[statKey];
  if (!Number.isFinite(val) || val <= 0) return null;

  const rounded = Math.round(val * 10) / 10;
  const suffix = statKey === 'hp' ? ' HP' : statKey === 'movespeed' ? ' MS' : '';
  return {
    value: rounded,
    displayValue: `${rounded}${suffix}`,
  };
}

export function createStatDuelRound(
  filter: StatCategoryKey,
  champions: readonly ChampionRecord[],
  details: Record<string, ChampionDetailRecord>,
  rng: () => number = Math.random,
  previousRightChampId?: string
): StatDuelRound {
  const stat =
    filter === 'mixed'
      ? pickSeeded(STAT_METAS, rng)
      : STAT_METAS.find((m) => m.key === filter) ?? STAT_METAS[0];

  const pool = champions
    .map((champ) => {
      const detail = details[champ.id];
      if (!detail) return null;
      const extracted = extractChampionStat(detail, stat.key);
      if (!extracted) return null;
      return {
        champ,
        ...extracted,
      };
    })
    .filter((entry): entry is StatDuelCompetitor => entry !== null);

  let left = previousRightChampId
    ? pool.find((p) => p.champ.id === previousRightChampId)
    : undefined;
  if (!left) {
    left = pickSeeded(pool, rng);
  }

  const rightCandidates = pool.filter(
    (p) => p.champ.id !== left.champ.id && p.value !== left.value
  );
  const right = pickSeeded(
    rightCandidates.length > 0 ? rightCandidates : pool,
    rng
  );

  return { stat, left, right };
}
