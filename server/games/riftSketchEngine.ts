import type {
  PartyGameAction,
  RiftSketchView,
  RoomSettings,
  SketchChatEntry,
  SketchDrawEvent,
} from '../../src/shared/partyProtocol';
import { buildSketchWordPool } from '../dataLoader';

interface SketchCallbacks {
  broadcastState: () => void;
  broadcastCanvasEvent: (event: SketchDrawEvent, exceptPlayerId?: string) => void;
  sendDirectNotice: (playerId: string, entry: SketchChatEntry) => void;
  awardScore: (playerId: string, delta: number) => void;
  getPlayerIds: () => string[];
  getPlayerName: (playerId: string) => string;
}

function normalizeAnswer(str: string): string {
  return str
    .toLowerCase()
    .replace(/['’.&-]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i += 1) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j += 1) {
      const tmp = dp[j];
      if (a[i - 1] === b[j - 1]) {
        dp[j] = prev;
      } else {
        dp[j] = 1 + Math.min(prev, dp[j], dp[j - 1]);
      }
      prev = tmp;
    }
  }
  return dp[n];
}

export function buildMaskedWord(
  word: string,
  revealedIndices: Set<number>
): string {
  return word
    .split('')
    .map((ch, idx) => {
      if (ch === ' ' || ch === '-' || ch === "'") return ch === ' ' ? '   ' : ch;
      return revealedIndices.has(idx) ? ch : '_';
    })
    .join(' ');
}

export class RiftSketchEngine {
  private roundNumber = 1;
  private turnOrder: string[] = [];
  private turnIndex = 0;
  private phase: RiftSketchView['phase'] = 'WORD_PICK';
  private drawerId = '';
  private secondsLeft = 10;
  private wordPool: string[] = [];
  private wordChoices: string[] = [];
  private secretWord = '';
  private revealedIndices = new Set<number>();
  private solvedIds: string[] = [];
  private strokeLog: SketchDrawEvent[] = [];
  private chat: SketchChatEntry[] = [];
  private privateChatByPlayer = new Map<string, SketchChatEntry[]>();
  private lastRevealWord: string | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private chatSeq = 0;

  constructor(
    private settings: RoomSettings,
    private cb: SketchCallbacks
  ) {
    this.wordPool = buildSketchWordPool(settings.sketchWordBank);
    this.turnOrder = [...cb.getPlayerIds()];
    this.startTurn();
    this.timer = setInterval(() => this.onTick(), 1000);
  }

  private pickThreeWords(): string[] {
    const out: string[] = [];
    let guard = 0;
    while (out.length < 3 && guard < 40) {
      guard += 1;
      const w = this.wordPool[Math.floor(Math.random() * this.wordPool.length)];
      if (w && !out.includes(w)) out.push(w);
    }
    return out.length > 0 ? out : ['Jinx', 'Infinity Edge', 'Teemo'];
  }

  private startTurn(): void {
    if (this.turnOrder.length === 0) {
      this.turnOrder = [...this.cb.getPlayerIds()];
    }
    this.drawerId = this.turnOrder[this.turnIndex] ?? this.turnOrder[0] ?? '';
    this.phase = 'WORD_PICK';
    this.secondsLeft = 12;
    this.wordChoices = this.pickThreeWords();
    this.secretWord = this.wordChoices[0];
    this.revealedIndices.clear();
    this.solvedIds = [];
    this.strokeLog = [];
    this.privateChatByPlayer.clear();
    this.lastRevealWord = null;
  }

  private startDrawing(word: string): void {
    this.secretWord = word;
    this.phase = 'DRAWING';
    this.secondsLeft = this.settings.sketchDrawTimeSec;
    this.revealedIndices.clear();
    this.solvedIds = [];
    this.strokeLog = [];
    this.pushChat(null, 'System', `${this.cb.getPlayerName(this.drawerId)} is drawing!`, 'system');
  }

  private pushChat(
    senderId: string | null,
    senderName: string,
    text: string,
    tone: SketchChatEntry['tone']
  ): void {
    this.chatSeq += 1;
    this.chat.push({
      id: `c${this.chatSeq}`,
      senderId,
      senderName,
      text,
      tone,
    });
    if (this.chat.length > 50) {
      this.chat = this.chat.slice(-50);
    }
  }

  private revealOneLetter(): void {
    const candidates: number[] = [];
    for (let i = 0; i < this.secretWord.length; i += 1) {
      const ch = this.secretWord[i];
      if (/[a-zA-Z0-9]/.test(ch) && !this.revealedIndices.has(i)) {
        candidates.push(i);
      }
    }
    if (candidates.length <= 1) return;
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    this.revealedIndices.add(pick);
  }

  private onTick(): void {
    if (this.phase === 'FINAL_PODIUM') return;

    this.secondsLeft -= 1;

    if (this.phase === 'DRAWING') {
      const total = this.settings.sketchDrawTimeSec;
      if (
        this.secondsLeft === Math.floor(total * 0.5) ||
        this.secondsLeft === Math.floor(total * 0.25)
      ) {
        this.revealOneLetter();
      }
    }

    if (this.secondsLeft > 0) {
      this.cb.broadcastState();
      return;
    }

    if (this.phase === 'WORD_PICK') {
      this.startDrawing(this.wordChoices[0]);
      this.cb.broadcastState();
      return;
    }

    if (this.phase === 'DRAWING') {
      this.enterReveal();
      this.cb.broadcastState();
      return;
    }

    if (this.phase === 'ROUND_REVEAL') {
      this.turnIndex += 1;
      if (this.turnIndex >= this.turnOrder.length) {
        if (this.roundNumber >= this.settings.sketchRounds) {
          this.phase = 'FINAL_PODIUM';
          this.destroy();
          this.cb.broadcastState();
          return;
        }
        this.roundNumber += 1;
        this.turnIndex = 0;
        this.turnOrder = [...this.cb.getPlayerIds()];
      }
      this.startTurn();
      this.cb.broadcastState();
    }
  }

  private enterReveal(): void {
    this.phase = 'ROUND_REVEAL';
    this.secondsLeft = 5;
    this.lastRevealWord = this.secretWord;
    this.pushChat(
      null,
      'System',
      `Time's up! The answer was "${this.secretWord}".`,
      'system'
    );
  }

  public getView(playerId: string): RiftSketchView {
    const isDrawer = playerId === this.drawerId;
    const isSolved = this.solvedIds.includes(playerId);
    const showWord =
      isDrawer ||
      isSolved ||
      this.phase === 'ROUND_REVEAL' ||
      this.phase === 'FINAL_PODIUM';

    return {
      kind: 'rift-sketch',
      phase: this.phase,
      roundNumber: this.roundNumber,
      totalRounds: this.settings.sketchRounds,
      turnIndex: this.turnIndex + 1,
      totalTurnsInRound: Math.max(1, this.turnOrder.length),
      drawerId: this.drawerId,
      secondsLeft: this.secondsLeft,
      maskedWord:
        this.phase === 'WORD_PICK'
          ? '...'
          : buildMaskedWord(this.secretWord, this.revealedIndices),
      wordChoices:
        isDrawer && this.phase === 'WORD_PICK' ? [...this.wordChoices] : null,
      secretWord: showWord ? this.secretWord : null,
      solvedPlayerIds: [...this.solvedIds],
      strokeLog: [...this.strokeLog],
      chat: [
        ...this.chat,
        ...(this.privateChatByPlayer.get(playerId) ?? []),
      ].slice(-50),
      lastRevealWord: this.lastRevealWord,
    };
  }

  public handleAction(
    playerId: string,
    action: PartyGameAction,
    _isHost: boolean
  ): void {
    if (action.game !== 'rift-sketch') return;

    if (action.type === 'PICK_WORD' && this.phase === 'WORD_PICK') {
      if (playerId !== this.drawerId) return;
      const chosen = this.wordChoices.includes(action.word)
        ? action.word
        : this.wordChoices[0];
      this.startDrawing(chosen);
      this.cb.broadcastState();
      return;
    }

    if (action.type === 'DRAW_EVENT' && this.phase === 'DRAWING') {
      if (playerId !== this.drawerId) return;
      const ev = action.event;
      if (ev.type === 'clear') {
        this.strokeLog = [];
      } else if (ev.type === 'undo') {
        this.strokeLog.pop();
      } else {
        if (this.strokeLog.length > 1500) {
          this.strokeLog.shift();
        }
        this.strokeLog.push(ev);
      }
      this.cb.broadcastCanvasEvent(ev, playerId);
      return;
    }

    if (action.type === 'SUBMIT_CHAT') {
      const text = action.text.trim().slice(0, 80);
      if (!text) return;
      const name = this.cb.getPlayerName(playerId);

      if (
        this.phase !== 'DRAWING' ||
        playerId === this.drawerId ||
        this.solvedIds.includes(playerId)
      ) {
        this.pushChat(playerId, name, text, 'chat');
        this.cb.broadcastState();
        return;
      }

      const normGuess = normalizeAnswer(text);
      const normSecret = normalizeAnswer(this.secretWord);

      if (normGuess === normSecret) {
        const ratio = Math.max(
          0,
          this.secondsLeft / Math.max(1, this.settings.sketchDrawTimeSec)
        );
        const pts = Math.round(150 + ratio * 350);
        this.solvedIds.push(playerId);
        this.cb.awardScore(playerId, pts);
        this.cb.awardScore(this.drawerId, 60);

        this.pushChat(
          playerId,
          'System',
          `${name} guessed the answer! (+${pts})`,
          'correct'
        );

        const guessers = this.cb
          .getPlayerIds()
          .filter((id) => id !== this.drawerId);
        if (guessers.length > 0 && guessers.every((id) => this.solvedIds.includes(id))) {
          this.enterReveal();
        }
        this.cb.broadcastState();
        return;
      }

      const dist = levenshteinDistance(normGuess, normSecret);
      if (normGuess.length >= 3 && dist <= 2) {
        this.chatSeq += 1;
        const notice: SketchChatEntry = {
          id: `c${this.chatSeq}`,
          senderId: null,
          senderName: 'Hint',
          text: `"${text}" is close!`,
          tone: 'close',
        };
        const existing = this.privateChatByPlayer.get(playerId) ?? [];
        existing.push(notice);
        this.privateChatByPlayer.set(playerId, existing.slice(-10));
        this.cb.sendDirectNotice(playerId, notice);
        return;
      }

      this.pushChat(playerId, name, text, 'chat');
      this.cb.broadcastState();
    }
  }

  public onPlayerRemoved(playerId: string): void {
    this.turnOrder = this.turnOrder.filter((id) => id !== playerId);
    if (playerId === this.drawerId && (this.phase === 'WORD_PICK' || this.phase === 'DRAWING')) {
      if (this.turnOrder.length > 0) {
        this.turnIndex = this.turnIndex % this.turnOrder.length;
        this.startTurn();
      }
    }
  }

  public destroy(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}
