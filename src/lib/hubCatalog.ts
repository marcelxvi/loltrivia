import type { KnowledgeGameId, PartyGameId } from '../types/game';

export interface KnowledgeGameMeta {
  id: KnowledgeGameId;
  name: string;
  tagline: string;
  description: string;
  badgeText: string;
  accentFrom: string;
  accentTo: string;
  heroChampId: string;
  heroSkinNum: number;
}

export interface PartyGameMeta {
  id: PartyGameId;
  name: string;
  tagline: string;
  description: string;
  playerCount: string;
  accentFrom: string;
  accentTo: string;
  heroChampId: string;
  heroSkinNum: number;
  supportsLocalPassPlay: boolean;
}

export const KNOWLEDGE_GAMES: KnowledgeGameMeta[] = [
  {
    id: 'ability',
    name: 'Ability / Passive Guesser',
    tagline: 'Spot the kit from one icon',
    description:
      'Identify the champion from a single Passive, Q, W, E, or R icon — flip on Hard Mode for grayscale & rotated icons.',
    badgeText: '865 Abilities',
    accentFrom: '#0AC8B9',
    accentTo: '#38BDF8',
    heroChampId: 'Hwei',
    heroSkinNum: 0,
  },
  {
    id: 'zoom',
    name: 'Zoomed Splash Crop',
    tagline: '4.2× macro splash detective',
    description:
      'Start tightly zoomed into a champion or skin splash art. Every miss zooms out a step and unlocks a clue.',
    badgeText: 'Champions & Skins',
    accentFrom: '#C89B3C',
    accentTo: '#F4C874',
    heroChampId: 'Caitlyn',
    heroSkinNum: 0,
  },
  {
    id: 'grid',
    name: 'Champion Grid (LoLdle)',
    tagline: 'Daily & Endless attribute deduction',
    description:
      'Deduce the mystery champion using color-coded Role, Resource, Range, Region, and Release Year feedback.',
    badgeText: 'Daily + Endless',
    accentFrom: '#10B981',
    accentTo: '#34D399',
    heroChampId: 'Viktor',
    heroSkinNum: 0,
  },
  {
    id: 'shopkeeper',
    name: "Shopkeeper's Quiz",
    tagline: 'Gold prices, recipes & Itemdle',
    description:
      'Test your Summoner’s Rift shop mastery across three modes: Gold Cost, Missing Build Component, and Itemdle.',
    badgeText: '202 Rift Items',
    accentFrom: '#F59E0B',
    accentTo: '#FBBF24',
    heroChampId: 'Ornn',
    heroSkinNum: 0,
  },
  {
    id: 'imposter-kit',
    name: 'Imposter Kit',
    tagline: 'Spot the odd one out',
    description:
      'Four abilities from one champion (or four skins from a skinline) plus one sneaky outsider. Click the imposter.',
    badgeText: 'Kits & Skinlines',
    accentFrom: '#EF4444',
    accentTo: '#F97316',
    heroChampId: 'Neeko',
    heroSkinNum: 0,
  },
  {
    id: 'stat-duel',
    name: 'Rift Stat Duel',
    tagline: 'Level 1 stats & Ult cooldowns',
    description:
      'Head-to-head Higher vs. Lower duels on Move Speed, Attack Range, Base HP, AD, Armor, and Rank 1 Ult Cooldown.',
    badgeText: '6 Live Stats',
    accentFrom: '#3B82F6',
    accentTo: '#0AC8B9',
    heroChampId: 'Jayce',
    heroSkinNum: 0,
  },
  {
    id: 'lore-quote',
    name: 'Quote & Lore Match',
    tagline: 'Redacted bios & iconic voice lines',
    description:
      'Guess champions from [REDACTED] official Runeterra lore snippets, iconic quotes, and champ-select voice clips.',
    badgeText: 'Lore + VO',
    accentFrom: '#A855F7',
    accentTo: '#EC4899',
    heroChampId: 'Jhin',
    heroSkinNum: 0,
  },
];

export const PARTY_GAMES: PartyGameMeta[] = [
  {
    id: 'imposter',
    name: 'Champion Imposter',
    tagline: '1-word clues & social deduction',
    description:
      'Everyone receives the same secret champion except 1–2 Imposters (Blind or Decoy). Drop a 1-word clue and vote out the faker.',
    playerCount: '3–8 Players',
    accentFrom: '#EF4444',
    accentTo: '#F59E0B',
    heroChampId: 'Shaco',
    heroSkinNum: 0,
    supportsLocalPassPlay: true,
  },
  {
    id: 'wavelength',
    name: 'Hextech Wavelength',
    tagline: 'Name 1 champion on the spectrum',
    description:
      'One Psychic sees the secret target zone between two League extremes and names a single champion. Debate where the needle lands.',
    playerCount: '2–8 Players',
    accentFrom: '#0AC8B9',
    accentTo: '#38BDF8',
    heroChampId: 'Ekko',
    heroSkinNum: 0,
    supportsLocalPassPlay: true,
  },
  {
    id: 'speed-buzzer',
    name: 'Speed Buzzer',
    tagline: 'Live 5-stage clue race',
    description:
      'Clues unlock every 5 seconds from Region + Year to Ability Icon and Zoomed Splash. Lock in faster than your friends for max points.',
    playerCount: '2–8 Players',
    accentFrom: '#C89B3C',
    accentTo: '#FDE68A',
    heroChampId: 'Zeri',
    heroSkinNum: 0,
    supportsLocalPassPlay: false,
  },
  {
    id: 'rift-sketch',
    name: 'Rift Sketch',
    tagline: 'Draw champs, items & abilities',
    description:
      '60 seconds on the Hextech canvas to sketch a League champion, item, or iconic spell while friends race to type the answer.',
    playerCount: '2–8 Players',
    accentFrom: '#A855F7',
    accentTo: '#0AC8B9',
    heroChampId: 'Hwei',
    heroSkinNum: 1,
    supportsLocalPassPlay: false,
  },
];

export function isKnowledgeGameId(val: string): val is KnowledgeGameId {
  return KNOWLEDGE_GAMES.some((g) => g.id === val);
}

export function isPartyGameId(val: string): val is PartyGameId {
  return PARTY_GAMES.some((g) => g.id === val);
}
