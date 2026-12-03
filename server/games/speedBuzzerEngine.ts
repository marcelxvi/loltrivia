import { getSpellIconUrl } from '../../src/shared/ddragonUrls';
import type {
  BuzzerClueBundle,
  PartyGameAction,
  RoomSettings,
  SpeedBuzzerView,
} from '../../src/shared/partyProtocol';
import type { ChampionRecord } from '../../src/types/game';
import { SERVER_CHAMPIONS, SERVER_CHAMPION_DETAILS } from '../dataLoader';

interface BuzzerCallbacks {
  broadcastState: () => void;
  awardScore: (playerId: string, delta: number) => void;
  getPlayerIds: () => string[];
}

const STAGE_POINTS = [500, 400, 300, 200, 100];

export class SpeedBuzzerEngine {
  private roundIndex = 0;
  private phase: SpeedBuzzerView['phase'] = 'COUNTDOWN';
  private stage = 1;
  private stageSecondsLeft = 3;
  private answerChamp: ChampionRecord = SERVER_CHAMPIONS[0];
  private abilityIconUrl = '';
  private abilitySlot = 'Q';
  private focalX = 50;
  private focalY = 38;
  private solvedIds: string[] = [];
  private roundPoints = new Map<string, number>();
  private lockouts = new Map<string, number>();
  private usedChampIds = new Set<string>();
  private tickTimer: ReturnType<typeof setInterval> | null = null;

  constructor(
    private settings: RoomSettings,
    private cb: BuzzerCallbacks
  ) {
    this.prepareNextRound();
    this.tickTimer = setInterval(() => this.onTick(), 1000);
  }

  private prepareNextRound(): void {
    this.roundIndex += 1;
    this.phase = 'COUNTDOWN';
    this.stage = 1;
    this.stageSecondsLeft = 2;
    this.solvedIds = [];
    this.roundPoints.clear();
    this.lockouts.clear();

    const fresh = SERVER_CHAMPIONS.filter((c) => !this.usedChampIds.has(c.id));
    const pool = fresh.length > 0 ? fresh : SERVER_CHAMPIONS;
    this.answerChamp = pool[Math.floor(Math.random() * pool.length)];
    this.usedChampIds.add(this.answerChamp.id);

    const detail = SERVER_CHAMPION_DETAILS[this.answerChamp.id];
    const spells = detail?.spells ?? [];
    const pickedSpell =
      spells[Math.floor(Math.random() * Math.max(1, spells.length))];
    this.abilityIconUrl = pickedSpell
      ? getSpellIconUrl(pickedSpell.image)
      : '';
    this.abilitySlot = pickedSpell?.key ?? 'Q';
    this.focalX = Math.round(30 + Math.random() * 40);
    this.focalY = Math.round(24 + Math.random() * 40);
  }

  private onTick(): void {
    if (this.phase === 'FINAL_PODIUM') return;

    this.stageSecondsLeft -= 1;
    if (this.stageSecondsLeft > 0) {
      this.cb.broadcastState();
      return;
    }

    if (this.phase === 'COUNTDOWN') {
      this.phase = 'ACTIVE_ROUND';
      this.stage = 1;
      this.stageSecondsLeft = this.settings.buzzerStageIntervalSec;
      this.cb.broadcastState();
      return;
    }

    if (this.phase === 'ACTIVE_ROUND') {
      if (this.stage < 5) {
        this.stage += 1;
        this.stageSecondsLeft = this.settings.buzzerStageIntervalSec;
      } else {
        this.enterReveal();
      }
      this.cb.broadcastState();
      return;
    }

    if (this.phase === 'ROUND_REVEAL') {
      if (this.roundIndex >= this.settings.buzzerRounds) {
        this.phase = 'FINAL_PODIUM';
        this.destroy();
      } else {
        this.prepareNextRound();
      }
      this.cb.broadcastState();
    }
  }

  private enterReveal(): void {
    this.phase = 'ROUND_REVEAL';
    this.stageSecondsLeft = 5;
  }

  private buildClues(): BuzzerClueBundle {
    const year = Number(this.answerChamp.releaseDate.slice(0, 4)) || 2010;
    const bundle: BuzzerClueBundle = {
      stage: this.phase === 'ROUND_REVEAL' ? 5 : this.stage,
      region: this.answerChamp.region,
      releaseYear: year,
    };

    if (this.stage >= 2 || this.phase === 'ROUND_REVEAL') {
      bundle.positions = this.answerChamp.positions;
      bundle.resource = this.answerChamp.resource;
      bundle.rangeType = this.answerChamp.rangeType;
    }
    if (this.stage >= 3 || this.phase === 'ROUND_REVEAL') {
      bundle.abilityIconUrl = this.abilityIconUrl;
      bundle.abilitySlot = this.abilitySlot;
    }
    if (this.stage >= 4 || this.phase === 'ROUND_REVEAL') {
      bundle.zoomSplashChampId = this.answerChamp.id;
      bundle.focalX = this.focalX;
      bundle.focalY = this.focalY;
    }

    return bundle;
  }

  public getView(playerId: string): SpeedBuzzerView {
    const mySolved = this.solvedIds.includes(playerId);
    const revealAnswer =
      mySolved ||
      this.phase === 'ROUND_REVEAL' ||
      this.phase === 'FINAL_PODIUM';

    return {
      kind: 'speed-buzzer',
      phase: this.phase,
      roundIndex: this.roundIndex,
      totalRounds: this.settings.buzzerRounds,
      stageSecondsLeft: this.stageSecondsLeft,
      clues:
        this.phase === 'COUNTDOWN' ? { stage: 0 } : this.buildClues(),
      solvedPlayerIds: [...this.solvedIds],
      roundPoints: Object.fromEntries(this.roundPoints.entries()),
      mySolved,
      myLockoutUntil: this.lockouts.get(playerId) ?? 0,
      answerChampId: revealAnswer ? this.answerChamp.id : null,
    };
  }

  public handleAction(
    playerId: string,
    action: PartyGameAction,
    _isHost: boolean
  ): void {
    if (action.game !== 'speed-buzzer') return;
    if (action.type !== 'SUBMIT_GUESS') return;
    if (this.phase !== 'ACTIVE_ROUND') return;
    if (this.solvedIds.includes(playerId)) return;

    const now = Date.now();
    const lockoutUntil = this.lockouts.get(playerId) ?? 0;
    if (now < lockoutUntil) return;

    if (action.champId === this.answerChamp.id) {
      const isFirst = this.solvedIds.length === 0;
      const basePts = STAGE_POINTS[this.stage - 1] ?? 100;
      const totalPts = basePts + (isFirst ? 50 : 0);

      this.solvedIds.push(playerId);
      this.roundPoints.set(playerId, totalPts);
      this.cb.awardScore(playerId, totalPts);

      const allSolved = this.cb
        .getPlayerIds()
        .every((id) => this.solvedIds.includes(id));
      if (allSolved) {
        this.enterReveal();
      }
      this.cb.broadcastState();
    } else {
      this.lockouts.set(playerId, now + 2000);
      this.cb.broadcastState();
    }
  }

  public onPlayerRemoved(_playerId: string): void {
    if (this.phase === 'ACTIVE_ROUND') {
      const allSolved = this.cb
        .getPlayerIds()
        .every((id) => this.solvedIds.includes(id));
      if (allSolved && this.cb.getPlayerIds().length > 0) {
        this.enterReveal();
      }
    }
  }

  public destroy(): void {
    if (this.tickTimer) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
  }
}
