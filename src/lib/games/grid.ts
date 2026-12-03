import type { ChampionRecord, RangeType } from '../../types/game';
import { createRng, getDailySeed, pickSeeded } from '../rng';

export type CellMatch = 'exact' | 'partial' | 'wrong';
export type YearDirection = 'exact' | 'newer' | 'older';

export interface GridGuessEvaluation {
  guess: ChampionRecord;
  isCorrect: boolean;
  positionsMatch: CellMatch;
  resourceMatch: CellMatch;
  rangeMatch: CellMatch;
  regionMatch: CellMatch;
  yearDirection: YearDirection;
  guessYear: number;
  targetYear: number;
}

export function getReleaseYear(champ: ChampionRecord): number {
  const year = Number(champ.releaseDate.slice(0, 4));
  return Number.isFinite(year) && year > 2000 ? year : 2009;
}

function comparePositions(guessPos: string[], targetPos: string[]): CellMatch {
  const gSet = new Set(guessPos);
  const tSet = new Set(targetPos);
  if (
    gSet.size === tSet.size &&
    Array.from(gSet).every((p) => tSet.has(p))
  ) {
    return 'exact';
  }
  if (Array.from(gSet).some((p) => tSet.has(p))) {
    return 'partial';
  }
  return 'wrong';
}

function compareRange(guessRange: RangeType, targetRange: RangeType): CellMatch {
  if (guessRange === targetRange) return 'exact';
  if (guessRange === 'Mixed' || targetRange === 'Mixed') return 'partial';
  return 'wrong';
}

export function evaluateGridGuess(
  guess: ChampionRecord,
  target: ChampionRecord
): GridGuessEvaluation {
  const guessYear = getReleaseYear(guess);
  const targetYear = getReleaseYear(target);

  let yearDirection: YearDirection = 'exact';
  if (targetYear > guessYear) yearDirection = 'newer';
  else if (targetYear < guessYear) yearDirection = 'older';

  return {
    guess,
    isCorrect: guess.id === target.id,
    positionsMatch: comparePositions(guess.positions, target.positions),
    resourceMatch: guess.resource === target.resource ? 'exact' : 'wrong',
    rangeMatch: compareRange(guess.rangeType, target.rangeType),
    regionMatch: guess.region === target.region ? 'exact' : 'wrong',
    yearDirection,
    guessYear,
    targetYear,
  };
}

export function pickDailyGridTarget(
  champions: readonly ChampionRecord[],
  dateKey: string
): ChampionRecord {
  const rng = createRng(getDailySeed('grid', dateKey));
  return pickSeeded(champions, rng);
}

export function formatGridShareText(
  evaluations: readonly GridGuessEvaluation[],
  dateKey: string
): string {
  const toEmoji = (m: CellMatch) =>
    m === 'exact' ? '🟩' : m === 'partial' ? '🟨' : '🟥';
  const rows = evaluations.map((ev) => {
    const yr =
      ev.yearDirection === 'exact'
        ? '🟩'
        : ev.yearDirection === 'newer'
          ? '⬆️'
          : '⬇️';
    return `${toEmoji(ev.positionsMatch)}${toEmoji(ev.resourceMatch)}${toEmoji(ev.rangeMatch)}${toEmoji(ev.regionMatch)}${yr}`;
  });
  return `LeagueParty Champion Grid (${dateKey}) — ${evaluations.length} ${
    evaluations.length === 1 ? 'guess' : 'guesses'
  }\n${rows.join('\n')}`;
}
