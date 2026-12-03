import type {
  PartyGameAction,
  RoomSettings,
  WavelengthView,
} from '../../src/shared/partyProtocol';
import {
  SERVER_CHAMPIONS_BY_ID,
  SERVER_WAVELENGTH_PROMPTS,
} from '../dataLoader';

interface WavelengthCallbacks {
  broadcastState: () => void;
  awardScore: (playerId: string, delta: number) => void;
  getPlayerIds: () => string[];
}

export function scoreWavelengthDistance(diff: number): number {
  if (diff <= 4) return 4;
  if (diff <= 10) return 3;
  if (diff <= 16) return 2;
  return 0;
}

export class WavelengthEngine {
  private roundIndex = 0;
  private phase: WavelengthView['phase'] = 'PSYCHIC_CLUE';
  private psychicId = '';
  private prompt = SERVER_WAVELENGTH_PROMPTS[0];
  private targetCenter = 50;
  private clueChampionId: string | null = null;
  private sharedNeedle = 50;
  private playerNeedles = new Map<string, number>();
  private lockedIds = new Set<string>();
  private lastRoundPoints: Record<string, number> | null = null;
  private coopTotalScore = 0;
  private usedPromptIds = new Set<string>();

  constructor(
    private settings: RoomSettings,
    private cb: WavelengthCallbacks
  ) {
    this.startRound();
  }

  private startRound(): void {
    const players = this.cb.getPlayerIds();
    this.roundIndex += 1;
    this.phase = 'PSYCHIC_CLUE';
    this.psychicId = players[(this.roundIndex - 1) % players.length] ?? '';
    this.clueChampionId = null;
    this.sharedNeedle = 50;
    this.playerNeedles.clear();
    this.lockedIds.clear();
    this.lastRoundPoints = null;
    this.targetCenter = Math.round(10 + Math.random() * 80);

    const cat = this.settings.wavelengthCategory;
    const pool =
      cat === 'all'
        ? SERVER_WAVELENGTH_PROMPTS
        : SERVER_WAVELENGTH_PROMPTS.filter((p) => p.category === cat);
    const fresh = pool.filter((p) => !this.usedPromptIds.has(p.id));
    const source = fresh.length > 0 ? fresh : pool;
    this.prompt = source[Math.floor(Math.random() * source.length)];
    this.usedPromptIds.add(this.prompt.id);
  }

  public getView(playerId: string): WavelengthView {
    const isPsychic = playerId === this.psychicId;
    const revealTarget =
      isPsychic || this.phase === 'REVEAL' || this.phase === 'FINAL_PODIUM';
    const revealAllNeedles =
      this.phase === 'REVEAL' || this.phase === 'FINAL_PODIUM';
    const visibleNeedles = revealAllNeedles
      ? Object.fromEntries(this.playerNeedles.entries())
      : this.playerNeedles.has(playerId)
        ? { [playerId]: this.playerNeedles.get(playerId)! }
        : {};

    return {
      kind: 'wavelength',
      phase: this.phase,
      roundIndex: this.roundIndex,
      totalRounds: this.settings.wavelengthRounds,
      psychicId: this.psychicId,
      prompt: this.prompt,
      clueChampionId: this.clueChampionId,
      mode: this.settings.wavelengthMode,
      sharedNeedle: this.sharedNeedle,
      playerNeedles: visibleNeedles,
      lockedPlayerIds: Array.from(this.lockedIds),
      targetCenter: revealTarget ? this.targetCenter : null,
      lastRoundPoints: this.lastRoundPoints,
      coopTotalScore: this.coopTotalScore,
    };
  }

  public handleAction(
    playerId: string,
    action: PartyGameAction,
    isHost: boolean
  ): void {
    if (action.game !== 'wavelength') return;

    if (action.type === 'SUBMIT_CLUE' && this.phase === 'PSYCHIC_CLUE') {
      if (playerId !== this.psychicId) return;
      if (!SERVER_CHAMPIONS_BY_ID.has(action.champId)) return;
      this.clueChampionId = action.champId;
      this.phase = 'TEAM_GUESS';
      this.cb.broadcastState();
      return;
    }

    if (action.type === 'MOVE_NEEDLE' && this.phase === 'TEAM_GUESS') {
      if (playerId === this.psychicId) return;
      const clamped = Math.max(0, Math.min(100, Math.round(action.value)));
      if (this.settings.wavelengthMode === 'coop') {
        this.sharedNeedle = clamped;
      } else {
        this.playerNeedles.set(playerId, clamped);
      }
      this.cb.broadcastState();
      return;
    }

    if (action.type === 'LOCK_GUESS' && this.phase === 'TEAM_GUESS') {
      if (playerId === this.psychicId) return;
      const clamped = Math.max(0, Math.min(100, Math.round(action.value)));

      if (this.settings.wavelengthMode === 'coop') {
        this.sharedNeedle = clamped;
        this.lockedIds.add(playerId);
        this.revealCoop();
      } else {
        this.playerNeedles.set(playerId, clamped);
        this.lockedIds.add(playerId);
        const guessers = this.cb
          .getPlayerIds()
          .filter((id) => id !== this.psychicId);
        if (guessers.every((id) => this.lockedIds.has(id))) {
          this.revealCompetitive();
        }
      }
      this.cb.broadcastState();
      return;
    }

    if (
      action.type === 'NEXT_ROUND' &&
      isHost &&
      this.phase === 'REVEAL'
    ) {
      if (this.roundIndex >= this.settings.wavelengthRounds) {
        this.phase = 'FINAL_PODIUM';
      } else {
        this.startRound();
      }
      this.cb.broadcastState();
    }
  }

  private revealCoop(): void {
    const pts = scoreWavelengthDistance(
      Math.abs(this.sharedNeedle - this.targetCenter)
    );
    this.coopTotalScore += pts;
    const roundPts: Record<string, number> = {};
    for (const id of this.cb.getPlayerIds()) {
      roundPts[id] = pts;
      if (pts > 0) this.cb.awardScore(id, pts);
    }
    this.lastRoundPoints = roundPts;
    this.phase = 'REVEAL';
  }

  private revealCompetitive(): void {
    const roundPts: Record<string, number> = {};
    let bestGuesserPts = 0;
    for (const id of this.cb.getPlayerIds()) {
      if (id === this.psychicId) continue;
      if (!this.playerNeedles.has(id)) {
        this.playerNeedles.set(id, 50);
      }
      const guess = this.playerNeedles.get(id) ?? 50;
      const pts = scoreWavelengthDistance(Math.abs(guess - this.targetCenter));
      roundPts[id] = pts;
      bestGuesserPts = Math.max(bestGuesserPts, pts);
      if (pts > 0) this.cb.awardScore(id, pts);
    }
    // Psychic earns points if at least one player nailed a zone
    if (this.psychicId) {
      roundPts[this.psychicId] = bestGuesserPts;
      if (bestGuesserPts > 0) this.cb.awardScore(this.psychicId, bestGuesserPts);
    }
    this.lastRoundPoints = roundPts;
    this.phase = 'REVEAL';
  }

  public onPlayerRemoved(playerId: string): void {
    this.lockedIds.delete(playerId);
    this.playerNeedles.delete(playerId);
    if (playerId === this.psychicId && this.phase !== 'FINAL_PODIUM') {
      const remaining = this.cb.getPlayerIds();
      if (remaining.length > 0) {
        this.startRound();
      }
      return;
    }

    if (
      this.phase === 'TEAM_GUESS' &&
      this.settings.wavelengthMode === 'competitive' &&
      playerId !== this.psychicId
    ) {
      const guessers = this.cb
        .getPlayerIds()
        .filter((id) => id !== this.psychicId);
      if (guessers.length > 0 && guessers.every((id) => this.lockedIds.has(id))) {
        this.revealCompetitive();
      }
    }
  }

  public destroy(): void {
    // No timers
  }
}
