import {
  IMPOSTER_NO_ONE_VOTE,
  type ImposterView,
  type PlayerPublic,
} from '../shared/partyProtocol';
import type { ChampionRecord } from '../types/game';
import { getChampionById } from './datasets';

export interface ImposterVoteEntry {
  voterName: string;
  targetLabel: string;
  votedNoImposter: boolean;
}

export type ImposterGuessOutcome = 'match' | 'miss' | 'none';

export interface ImposterRoundSummary {
  badge: string;
  headline: string;
  subtitle: string;
  tone: 'crew' | 'imposter' | 'chaos';
  actualChampion: ChampionRecord | null;
  guessedChampion: ChampionRecord | null;
  guessOutcome: ImposterGuessOutcome;
  guesserName: string | null;
  accusedName: string | null;
  imposterNames: string[];
  votes: ImposterVoteEntry[];
}

/** Builds the player-facing round-end summary for online Champion Imposter. */
export function buildImposterRoundSummary(
  view: ImposterView,
  players: PlayerPublic[]
): ImposterRoundSummary {
  const playerMap = new Map(players.map((p) => [p.id, p]));
  const actualChampion = view.secretChampionId
    ? (getChampionById(view.secretChampionId) ?? null)
    : null;
  const guessedChampion = view.imposterLastGuessChampId
    ? (getChampionById(view.imposterLastGuessChampId) ?? null)
    : null;

  const guesserId = guessedChampion
    ? (view.imposterGuessByPlayerId ?? view.accusedPlayerId)
    : null;
  const guesserName = guesserId
    ? (playerMap.get(guesserId)?.nickname ?? null)
    : null;
  const accusedName = view.accusedPlayerId
    ? (playerMap.get(view.accusedPlayerId)?.nickname ?? null)
    : null;
  const imposterNames = (view.imposterIds ?? [])
    .map((id) => playerMap.get(id)?.nickname)
    .filter((name): name is string => Boolean(name));

  let guessOutcome: ImposterGuessOutcome = 'none';
  if (guessedChampion && actualChampion) {
    guessOutcome =
      guessedChampion.id === actualChampion.id ? 'match' : 'miss';
  }

  let badge: string;
  let headline: string;
  let subtitle: string;
  let tone: 'crew' | 'imposter' | 'chaos';

  if (view.roundTwist === 'all-imposters') {
    badge = 'Plot Twist · Chaos Round!';
    headline = 'EVERYONE WAS AN IMPOSTER!';
    subtitle = 'Nobody had the secret champion — pure bluffing chaos!';
    tone = 'chaos';
  } else if (view.roundTwist === 'no-imposters') {
    badge = 'Plot Twist · Zero Imposters!';
    headline = 'NOBODY WAS THE IMPOSTER!';
    if (view.winner === 'crew') {
      subtitle =
        'Crew saw through the paranoia and voted No Imposter! (+100 each)';
      tone = 'crew';
    } else {
      subtitle =
        'Paranoia won — everyone actually had the exact same champion!';
      tone = 'chaos';
    }
  } else if (guessOutcome === 'match') {
    badge = 'Imposter Victory!';
    headline = 'IMPOSTER STOLE THE WIN!';
    subtitle = `${guesserName ?? 'The Imposter'} was caught, but nailed the secret champion! (+150)`;
    tone = 'imposter';
  } else if (guessOutcome === 'miss') {
    badge = 'Crew Victory!';
    headline = 'IMPOSTER CAUGHT & MISSED!';
    subtitle = `${guesserName ?? 'The Imposter'} was caught and guessed wrong — Crew wins! (+100 each)`;
    tone = 'crew';
  } else if (view.winner === 'crew') {
    badge = 'Crew Victory!';
    headline = 'IMPOSTER VOTED OUT!';
    subtitle = accusedName
      ? `Crew caught ${accusedName}! (+100 each)`
      : 'Crew caught the Imposter! (+100 each)';
    tone = 'crew';
  } else if (accusedName) {
    badge = 'Imposter Victory!';
    headline = 'WRONG PLAYER VOTED OUT!';
    subtitle = `Crew voted out ${accusedName} (Innocent) — Imposter survived! (+150)`;
    tone = 'imposter';
  } else {
    badge = 'Imposter Victory!';
    headline = 'IMPOSTER ESCAPED!';
    subtitle = 'Vote tied or skipped — Imposter survived! (+150)';
    tone = 'imposter';
  }

  const votes: ImposterVoteEntry[] = Object.entries(view.votesByVoter ?? {}).map(
    ([voterId, targetId]) => {
      const voterName = playerMap.get(voterId)?.nickname ?? 'Unknown';
      if (targetId === IMPOSTER_NO_ONE_VOTE) {
        return {
          voterName,
          targetLabel: 'No Imposter',
          votedNoImposter: true,
        };
      }
      return {
        voterName,
        targetLabel: playerMap.get(targetId)?.nickname ?? 'Unknown',
        votedNoImposter: false,
      };
    }
  );

  return {
    badge,
    headline,
    subtitle,
    tone,
    actualChampion,
    guessedChampion,
    guessOutcome,
    guesserName,
    accusedName,
    imposterNames,
    votes,
  };
}
