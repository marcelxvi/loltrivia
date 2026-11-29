export interface TriviaRank {
  name: string;
  minScore: number;
  color: string;
  glow: string;
  border: string;
  bg: string;
}

const RANKS: TriviaRank[] = [
  {
    name: 'Challenger',
    minScore: 25,
    color: '#F4C874',
    glow: 'rgba(244, 200, 116, 0.45)',
    border: 'rgba(244, 200, 116, 0.7)',
    bg: 'rgba(244, 200, 116, 0.14)',
  },
  {
    name: 'Grandmaster',
    minScore: 20,
    color: '#F87171',
    glow: 'rgba(248, 113, 113, 0.4)',
    border: 'rgba(248, 113, 113, 0.65)',
    bg: 'rgba(248, 113, 113, 0.14)',
  },
  {
    name: 'Master',
    minScore: 16,
    color: '#C084FC',
    glow: 'rgba(192, 132, 252, 0.4)',
    border: 'rgba(192, 132, 252, 0.65)',
    bg: 'rgba(192, 132, 252, 0.14)',
  },
  {
    name: 'Diamond',
    minScore: 12,
    color: '#60A5FA',
    glow: 'rgba(96, 165, 250, 0.4)',
    border: 'rgba(96, 165, 250, 0.65)',
    bg: 'rgba(96, 165, 250, 0.14)',
  },
  {
    name: 'Emerald',
    minScore: 9,
    color: '#34D399',
    glow: 'rgba(52, 211, 153, 0.38)',
    border: 'rgba(52, 211, 153, 0.6)',
    bg: 'rgba(52, 211, 153, 0.14)',
  },
  {
    name: 'Platinum',
    minScore: 7,
    color: '#2DD4BF',
    glow: 'rgba(45, 212, 191, 0.35)',
    border: 'rgba(45, 212, 191, 0.55)',
    bg: 'rgba(45, 212, 191, 0.12)',
  },
  {
    name: 'Gold',
    minScore: 5,
    color: '#EAB308',
    glow: 'rgba(234, 179, 8, 0.35)',
    border: 'rgba(234, 179, 8, 0.55)',
    bg: 'rgba(234, 179, 8, 0.12)',
  },
  {
    name: 'Silver',
    minScore: 3,
    color: '#CBD5E1',
    glow: 'rgba(203, 213, 225, 0.3)',
    border: 'rgba(203, 213, 225, 0.45)',
    bg: 'rgba(203, 213, 225, 0.1)',
  },
  {
    name: 'Bronze',
    minScore: 1,
    color: '#D97742',
    glow: 'rgba(217, 119, 66, 0.3)',
    border: 'rgba(217, 119, 66, 0.45)',
    bg: 'rgba(217, 119, 66, 0.12)',
  },
  {
    name: 'Iron',
    minScore: 0,
    color: '#94A3B8',
    glow: 'rgba(148, 163, 184, 0.25)',
    border: 'rgba(148, 163, 184, 0.35)',
    bg: 'rgba(148, 163, 184, 0.1)',
  },
];

export function getRankForScore(score: number): TriviaRank {
  return RANKS.find((r) => score >= r.minScore) ?? RANKS[RANKS.length - 1];
}
