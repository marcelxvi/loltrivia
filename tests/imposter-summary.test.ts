import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildImposterRoundSummary } from '../src/lib/imposterSummary';
import { APP_VERSION } from '../src/lib/version';
import {
  IMPOSTER_NO_ONE_VOTE,
  type ImposterView,
  type PlayerPublic,
} from '../src/shared/partyProtocol';

const PLAYERS: PlayerPublic[] = [
  { id: 'p1', nickname: 'Sam', avatarChampId: 'Ahri', isHost: true, connected: true, score: 100 },
  { id: 'p2', nickname: 'Mia', avatarChampId: 'Lux', isHost: false, connected: true, score: 100 },
  { id: 'p3', nickname: 'Alex', avatarChampId: 'Jhin', isHost: false, connected: true, score: 0 },
];

function makeResultView(overrides: Partial<ImposterView> = {}): ImposterView {
  return {
    kind: 'imposter',
    phase: 'ROUND_RESULT',
    roundNumber: 1,
    totalClueRounds: 2,
    currentClueRound: 2,
    turnOrder: ['p1', 'p2', 'p3'],
    activeTurnPlayerId: null,
    clues: [],
    votedPlayerIds: ['p1', 'p2', 'p3'],
    myRole: 'crew',
    myChampionId: 'Jhin',
    myReady: true,
    readyPlayerIds: ['p1', 'p2', 'p3'],
    accusedPlayerId: 'p3',
    secretChampionId: 'Jhin',
    imposterIds: ['p3'],
    votesByVoter: { p1: 'p3', p2: 'p3', p3: 'p1' },
    winner: 'crew',
    roundTwist: 'normal',
    imposterLastGuessChampId: null,
    imposterGuessByPlayerId: null,
    ...overrides,
  };
}

describe('buildImposterRoundSummary', () => {
  it('handles caught imposter who steals the win with exact guess', () => {
    const summary = buildImposterRoundSummary(
      makeResultView({
        winner: 'imposter',
        imposterLastGuessChampId: 'Jhin',
        imposterGuessByPlayerId: 'p3',
      }),
      PLAYERS
    );
    expect(summary.tone).toBe('imposter');
    expect(summary.headline).toBe('IMPOSTER STOLE THE WIN!');
    expect(summary.guessOutcome).toBe('match');
    expect(summary.actualChampion?.id).toBe('Jhin');
    expect(summary.guessedChampion?.id).toBe('Jhin');
    expect(summary.guesserName).toBe('Alex');
  });

  it('handles caught imposter who guesses wrong', () => {
    const summary = buildImposterRoundSummary(
      makeResultView({
        winner: 'crew',
        imposterLastGuessChampId: 'Aphelios',
        imposterGuessByPlayerId: 'p3',
      }),
      PLAYERS
    );
    expect(summary.tone).toBe('crew');
    expect(summary.headline).toBe('IMPOSTER CAUGHT & MISSED!');
    expect(summary.guessOutcome).toBe('miss');
    expect(summary.actualChampion?.id).toBe('Jhin');
    expect(summary.guessedChampion?.id).toBe('Aphelios');
    expect(summary.guesserName).toBe('Alex');
  });

  it('handles caught imposter without last-chance guess', () => {
    const summary = buildImposterRoundSummary(makeResultView(), PLAYERS);
    expect(summary.tone).toBe('crew');
    expect(summary.headline).toBe('IMPOSTER VOTED OUT!');
    expect(summary.guessOutcome).toBe('none');
    expect(summary.guessedChampion).toBeNull();
  });

  it('handles wrong player voted out', () => {
    const summary = buildImposterRoundSummary(
      makeResultView({ accusedPlayerId: 'p2', winner: 'imposter' }),
      PLAYERS
    );
    expect(summary.tone).toBe('imposter');
    expect(summary.headline).toBe('WRONG PLAYER VOTED OUT!');
    expect(summary.subtitle).toContain('Mia (Innocent)');
  });

  it('handles tie or no-imposter vote in a normal round', () => {
    const summary = buildImposterRoundSummary(
      makeResultView({
        accusedPlayerId: null,
        winner: 'imposter',
        votesByVoter: {
          p1: IMPOSTER_NO_ONE_VOTE,
          p2: IMPOSTER_NO_ONE_VOTE,
          p3: 'p1',
        },
      }),
      PLAYERS
    );
    expect(summary.tone).toBe('imposter');
    expect(summary.headline).toBe('IMPOSTER ESCAPED!');
    expect(summary.votes[0]).toEqual({
      voterName: 'Sam',
      targetLabel: 'No Imposter',
      votedNoImposter: true,
    });
  });

  it('handles all-imposters and no-imposters twist rounds', () => {
    const allImp = buildImposterRoundSummary(
      makeResultView({
        roundTwist: 'all-imposters',
        winner: 'chaos',
        secretChampionId: null,
        imposterIds: ['p1', 'p2', 'p3'],
      }),
      PLAYERS
    );
    expect(allImp.tone).toBe('chaos');
    expect(allImp.headline).toBe('EVERYONE WAS AN IMPOSTER!');
    expect(allImp.actualChampion).toBeNull();

    const noImpWin = buildImposterRoundSummary(
      makeResultView({
        roundTwist: 'no-imposters',
        winner: 'crew',
        accusedPlayerId: null,
        imposterIds: [],
      }),
      PLAYERS
    );
    expect(noImpWin.tone).toBe('crew');
    expect(noImpWin.headline).toBe('NOBODY WAS THE IMPOSTER!');

    const noImpFail = buildImposterRoundSummary(
      makeResultView({
        roundTwist: 'no-imposters',
        winner: 'chaos',
        accusedPlayerId: 'p2',
        imposterIds: [],
      }),
      PLAYERS
    );
    expect(noImpFail.tone).toBe('chaos');
    expect(noImpFail.headline).toBe('NOBODY WAS THE IMPOSTER!');
  });
});

describe('APP_VERSION', () => {
  it('matches package.json version in 1.X.X SemVer format', () => {
    const pkg = JSON.parse(
      fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8')
    ) as { version: string };
    expect(APP_VERSION).toBe(pkg.version);
    expect(APP_VERSION).toMatch(/^1\.\d+\.\d+$/);
  });
});
