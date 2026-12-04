import {
  IMPOSTER_NO_ONE_VOTE,
  type ImposterClueEntry,
  type ImposterView,
  type PartyGameAction,
  type RoomSettings,
} from '../../src/shared/partyProtocol';
import { SERVER_CHAMPIONS } from '../dataLoader';

export interface EngineCallbacks {
  broadcastState: () => void;
  awardScore: (playerId: string, delta: number) => void;
  getPlayerIds: () => string[];
}

export interface PartyGameEngine {
  getView(playerId: string): ImposterView;
  handleAction(playerId: string, action: PartyGameAction, isHost: boolean): void;
  onPlayerRemoved(playerId: string): void;
  destroy(): void;
}

export type ImposterRoundTwist = 'normal' | 'all-imposters' | 'no-imposters';

export function pickImposterTwist(
  playerCount: number,
  twistEnabled: boolean,
  roll: number
): ImposterRoundTwist {
  if (!twistEnabled || playerCount < 3) return 'normal';
  if (roll < 0.05) return 'all-imposters';
  if (roll < 0.10) return 'no-imposters';
  return 'normal';
}

function shuffle<T>(arr: readonly T[], rng: () => number = Math.random): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export class ImposterEngine implements PartyGameEngine {
  private roundNumber = 0;
  private phase: ImposterView['phase'] = 'ROLE_REVEAL';
  private secretChampId = 'Jhin';
  private decoyChampId = 'Aphelios';
  private imposterIds = new Set<string>();
  private decoyByPlayer = new Map<string, string>();
  private roundTwist: ImposterRoundTwist = 'normal';
  private turnOrder: string[] = [];
  private currentClueRound = 1;
  private turnCursor = 0;
  private clues: ImposterClueEntry[] = [];
  private readyIds = new Set<string>();
  private votes = new Map<string, string>();
  private accusedPlayerId: string | null = null;
  private winner: 'crew' | 'imposter' | 'chaos' | null = null;
  private imposterLastGuessChampId: string | null = null;
  private imposterGuessByPlayerId: string | null = null;

  constructor(
    private settings: RoomSettings,
    private cb: EngineCallbacks,
    private rng: () => number = Math.random
  ) {
    this.startRound();
  }

  private startRound(): void {
    const playerIds = this.cb.getPlayerIds();
    this.roundNumber += 1;
    this.phase = 'ROLE_REVEAL';
    this.currentClueRound = 1;
    this.turnCursor = 0;
    this.clues = [];
    this.readyIds.clear();
    this.votes.clear();
    this.decoyByPlayer.clear();
    this.accusedPlayerId = null;
    this.winner = null;
    this.imposterLastGuessChampId = null;
    this.imposterGuessByPlayerId = null;

    const secret =
      SERVER_CHAMPIONS[Math.floor(this.rng() * SERVER_CHAMPIONS.length)];
    this.secretChampId = secret.id;

    const sameRolePool = SERVER_CHAMPIONS.filter(
      (c) => c.id !== secret.id && c.role === secret.role
    );
    const decoyPool =
      sameRolePool.length > 0
        ? sameRolePool
        : SERVER_CHAMPIONS.filter((c) => c.id !== secret.id);
    this.decoyChampId =
      decoyPool[Math.floor(this.rng() * decoyPool.length)].id;

    this.roundTwist = pickImposterTwist(
      playerIds.length,
      this.settings.imposterTwistRounds,
      this.rng()
    );

    const shuffled = shuffle(playerIds, this.rng);
    if (this.roundTwist === 'all-imposters') {
      this.imposterIds = new Set(playerIds);
      const shuffledDecoys = shuffle(decoyPool, this.rng);
      playerIds.forEach((id, idx) => {
        this.decoyByPlayer.set(
          id,
          shuffledDecoys[idx % shuffledDecoys.length].id
        );
      });
    } else if (this.roundTwist === 'no-imposters') {
      this.imposterIds = new Set();
    } else {
      const maxImposters =
        shuffled.length >= 5 && this.settings.imposterCount === 2 ? 2 : 1;
      this.imposterIds = new Set(shuffled.slice(0, maxImposters));
    }

    this.turnOrder = shuffle(playerIds, this.rng);
  }

  public getView(playerId: string): ImposterView {
    const isImposter = this.imposterIds.has(playerId);
    const revealed = this.phase === 'ROUND_RESULT';

    let myChampionId: string | null = this.secretChampId;
    if (isImposter && !revealed) {
      myChampionId =
        this.settings.imposterMode === 'decoy'
          ? this.decoyByPlayer.get(playerId) ?? this.decoyChampId
          : null;
    }

    const activeTurnPlayerId =
      this.phase === 'CLUE_TURN'
        ? this.turnOrder[this.turnCursor] ?? null
        : null;

    return {
      kind: 'imposter',
      phase: this.phase,
      roundNumber: this.roundNumber,
      totalClueRounds: this.settings.imposterClueRounds,
      currentClueRound: this.currentClueRound,
      turnOrder: [...this.turnOrder],
      activeTurnPlayerId,
      clues: [...this.clues],
      votedPlayerIds: Array.from(this.votes.keys()),
      myRole: isImposter ? 'imposter' : 'crew',
      myChampionId,
      myReady: this.readyIds.has(playerId),
      readyPlayerIds: Array.from(this.readyIds),
      accusedPlayerId:
        this.phase === 'IMPOSTER_GUESS' || revealed
          ? this.accusedPlayerId
          : null,
      secretChampionId:
        revealed && this.roundTwist !== 'all-imposters'
          ? this.secretChampId
          : null,
      imposterIds: revealed ? Array.from(this.imposterIds) : null,
      votesByVoter: revealed ? Object.fromEntries(this.votes.entries()) : null,
      winner: revealed ? this.winner : null,
      roundTwist: revealed ? this.roundTwist : null,
      imposterLastGuessChampId: revealed ? this.imposterLastGuessChampId : null,
      imposterGuessByPlayerId: revealed ? this.imposterGuessByPlayerId : null,
    };
  }

  public handleAction(
    playerId: string,
    action: PartyGameAction,
    isHost: boolean
  ): void {
    if (action.game !== 'imposter') return;

    if (action.type === 'READY_TOGGLE' && this.phase === 'ROLE_REVEAL') {
      if (this.readyIds.has(playerId)) this.readyIds.delete(playerId);
      else this.readyIds.add(playerId);

      const allReady = this.cb
        .getPlayerIds()
        .every((id) => this.readyIds.has(id));
      if (allReady && this.turnOrder.length > 0) {
        this.phase = 'CLUE_TURN';
      }
      this.cb.broadcastState();
      return;
    }

    if (
      action.type === 'START_CLUES' &&
      isHost &&
      this.phase === 'ROLE_REVEAL'
    ) {
      this.phase = 'CLUE_TURN';
      this.cb.broadcastState();
      return;
    }

    if (action.type === 'SUBMIT_CLUE' && this.phase === 'CLUE_TURN') {
      const expected = this.turnOrder[this.turnCursor];
      if (playerId !== expected) return;
      const cleaned = action.clue.trim().slice(0, 28);
      if (!cleaned) return;

      this.clues.push({
        playerId,
        round: this.currentClueRound,
        clue: cleaned,
      });

      this.turnCursor += 1;
      if (this.turnCursor >= this.turnOrder.length) {
        if (this.currentClueRound < this.settings.imposterClueRounds) {
          this.currentClueRound += 1;
          this.turnCursor = 0;
        } else {
          this.phase = 'VOTING';
        }
      }
      this.cb.broadcastState();
      return;
    }

    if (action.type === 'CAST_VOTE' && this.phase === 'VOTING') {
      const validIds = new Set(this.cb.getPlayerIds());
      if (
        action.targetPlayerId !== IMPOSTER_NO_ONE_VOTE &&
        !validIds.has(action.targetPlayerId)
      ) {
        return;
      }
      this.votes.set(playerId, action.targetPlayerId);

      const activeIds = this.cb.getPlayerIds();
      if (activeIds.every((id) => this.votes.has(id))) {
        this.resolveVoting();
      }
      this.cb.broadcastState();
      return;
    }

    if (
      action.type === 'IMPOSTER_GUESS_CHAMP' &&
      this.phase === 'IMPOSTER_GUESS'
    ) {
      if (playerId !== this.accusedPlayerId && !this.imposterIds.has(playerId)) {
        return;
      }
      if (!SERVER_CHAMPIONS.some((c) => c.id === action.champId)) {
        return;
      }
      this.imposterGuessByPlayerId = playerId;
      this.imposterLastGuessChampId = action.champId;
      const guessedRight = action.champId === this.secretChampId;
      this.finishRound(guessedRight ? 'imposter' : 'crew');
      this.cb.broadcastState();
      return;
    }

    if (
      action.type === 'NEXT_ROUND' &&
      isHost &&
      this.phase === 'ROUND_RESULT'
    ) {
      this.startRound();
      this.cb.broadcastState();
    }
  }

  private resolveVoting(): void {
    const counts = new Map<string, number>();
    for (const target of this.votes.values()) {
      counts.set(target, (counts.get(target) ?? 0) + 1);
    }
    let topId: string | null = null;
    let topCount = -1;
    let tie = false;
    for (const [id, count] of counts.entries()) {
      if (count > topCount) {
        topId = id;
        topCount = count;
        tie = false;
      } else if (count === topCount) {
        tie = true;
      }
    }

    if (this.roundTwist === 'all-imposters') {
      this.accusedPlayerId =
        tie || !topId || topId === IMPOSTER_NO_ONE_VOTE ? null : topId;
      this.finishRound('chaos');
      return;
    }

    if (this.roundTwist === 'no-imposters') {
      if (!tie && topId === IMPOSTER_NO_ONE_VOTE) {
        this.accusedPlayerId = null;
        this.finishRound('crew');
        return;
      }
      this.accusedPlayerId =
        tie || !topId || topId === IMPOSTER_NO_ONE_VOTE ? null : topId;
      this.finishRound('chaos');
      return;
    }

    if (tie || !topId || topId === IMPOSTER_NO_ONE_VOTE) {
      this.accusedPlayerId = null;
      this.finishRound('imposter');
      return;
    }

    this.accusedPlayerId = topId;
    const caughtImposter = this.imposterIds.has(topId);

    if (caughtImposter && this.settings.imposterAllowLastGuess) {
      this.phase = 'IMPOSTER_GUESS';
      return;
    }

    this.finishRound(caughtImposter ? 'crew' : 'imposter');
  }

  private finishRound(winner: 'crew' | 'imposter' | 'chaos'): void {
    this.winner = winner;
    this.phase = 'ROUND_RESULT';

    if (this.roundTwist === 'all-imposters') {
      for (const id of this.cb.getPlayerIds()) {
        this.cb.awardScore(id, id === this.accusedPlayerId ? 50 : 100);
      }
      return;
    }

    if (this.roundTwist === 'no-imposters') {
      if (winner === 'crew') {
        for (const id of this.cb.getPlayerIds()) {
          this.cb.awardScore(id, 100);
        }
      }
      return;
    }

    for (const id of this.cb.getPlayerIds()) {
      const isImp = this.imposterIds.has(id);
      if (winner === 'crew' && !isImp) {
        this.cb.awardScore(id, 100);
      } else if (winner === 'imposter' && isImp) {
        this.cb.awardScore(id, 150);
      }
    }
  }

  public onPlayerRemoved(playerId: string): void {
    this.turnOrder = this.turnOrder.filter((id) => id !== playerId);
    this.readyIds.delete(playerId);
    this.votes.delete(playerId);
    this.decoyByPlayer.delete(playerId);
    if (this.phase === 'CLUE_TURN' && this.turnOrder.length > 0) {
      if (this.turnCursor >= this.turnOrder.length) {
        this.turnCursor = 0;
        this.phase = 'VOTING';
      }
    }
  }

  public destroy(): void {
    // No active timers
  }
}
