import { CHAMPION_QUOTES, type ChampionQuote } from '../../data/quotes';
import type { ChampionDetailRecord, ChampionRecord } from '../../types/game';
import { pickSeeded } from '../rng';

export type LoreQuoteMode = 'mixed' | 'lore' | 'quote';

export interface LoreQuoteQuestion {
  kind: 'lore' | 'quote';
  champ: ChampionRecord;
  promptText: string;
  hintText?: string;
  hasMatchingVoice: boolean;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function redactLore(lore: string, champ: ChampionRecord): string {
  const tokens = new Set<string>([champ.name, champ.title]);
  for (const part of champ.name.split(/[\s'&.]+/)) {
    if (part.length >= 3) tokens.add(part);
  }

  // Pick 2-3 informative sentences from the middle/beginning of the lore
  const sentences = lore
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 25);

  const excerpt =
    sentences.length >= 3
      ? sentences.slice(0, 3).join(' ')
      : sentences.join(' ') || lore;

  let redacted = excerpt;
  const sortedTokens = Array.from(tokens).sort((a, b) => b.length - a.length);
  for (const token of sortedTokens) {
    const regex = new RegExp(`\\b${escapeRegExp(token)}\\b`, 'gi');
    redacted = redacted.replace(regex, '[REDACTED]');
  }
  return redacted;
}

export function createLoreQuoteQuestion(
  mode: LoreQuoteMode,
  champions: readonly ChampionRecord[],
  details: Record<string, ChampionDetailRecord>,
  usedKeys: Set<string>,
  rng: () => number = Math.random
): LoreQuoteQuestion {
  const champMap = new Map(champions.map((c) => [c.id, c]));
  const chosenKind: 'lore' | 'quote' =
    mode === 'mixed' ? (rng() < 0.5 ? 'quote' : 'lore') : mode;

  if (chosenKind === 'quote') {
    const validQuotes = CHAMPION_QUOTES.filter((q) => champMap.has(q.champId));
    const freshQuotes = validQuotes.filter(
      (q) => !usedKeys.has(`quote:${q.champId}`)
    );
    const chosen: ChampionQuote = pickSeeded(
      freshQuotes.length > 0 ? freshQuotes : validQuotes,
      rng
    );
    return {
      kind: 'quote',
      champ: champMap.get(chosen.champId)!,
      promptText: chosen.quote,
      hintText: chosen.hint,
      hasMatchingVoice: chosen.hasMatchingVoice ?? true,
    };
  }

  const lorePool = champions.filter((c) => (details[c.id]?.lore.length ?? 0) > 40);
  const freshLore = lorePool.filter((c) => !usedKeys.has(`lore:${c.id}`));
  const champ = pickSeeded(freshLore.length > 0 ? freshLore : lorePool, rng);

  return {
    kind: 'lore',
    champ,
    promptText: redactLore(details[champ.id].lore, champ),
    hintText: champ.title,
    hasMatchingVoice: false,
  };
}
