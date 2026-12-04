import type { WavelengthCategory } from '../data/wavelengthPrompts';
import type { PartyGameId } from '../types/game';

export const WS_CLOSE_IDLE_TIMEOUT = 4001;
export const WS_CLOSE_ROOM_CLOSED = 4002;
export const WS_CLOSE_KICKED = 4003;
export const IMPOSTER_NO_ONE_VOTE = '__NO_IMPOSTER__';

export interface PlayerPublic {
  id: string;
  nickname: string;
  avatarChampId: string;
  isHost: boolean;
  connected: boolean;
  score: number;
}

export interface RoomSettings {
  showBriefing: boolean;

  imposterCount: 1 | 2;
  imposterMode: 'blind' | 'decoy';
  imposterClueRounds: 1 | 2 | 3;
  imposterAllowLastGuess: boolean;
  imposterTwistRounds: boolean;

  wavelengthRounds: number;
  wavelengthMode: 'coop' | 'competitive';
  wavelengthCategory: WavelengthCategory;

  buzzerRounds: number;
  buzzerStageIntervalSec: number;

  sketchRounds: number;
  sketchDrawTimeSec: number;
  sketchWordBank: 'mixed' | 'champions' | 'items' | 'abilities';
}

export const DEFAULT_ROOM_SETTINGS: RoomSettings = {
  showBriefing: true,

  imposterCount: 1,
  imposterMode: 'blind',
  imposterClueRounds: 2,
  imposterAllowLastGuess: true,
  imposterTwistRounds: true,

  wavelengthRounds: 5,
  wavelengthMode: 'coop',
  wavelengthCategory: 'all',

  buzzerRounds: 8,
  buzzerStageIntervalSec: 5,

  sketchRounds: 2,
  sketchDrawTimeSec: 60,
  sketchWordBank: 'mixed',
};

// ---------------- Imposter View & Actions ----------------
export interface ImposterClueEntry {
  playerId: string;
  round: number;
  clue: string;
}

export interface ImposterView {
  kind: 'imposter';
  phase: 'ROLE_REVEAL' | 'CLUE_TURN' | 'VOTING' | 'IMPOSTER_GUESS' | 'ROUND_RESULT';
  roundNumber: number;
  totalClueRounds: number;
  currentClueRound: number;
  turnOrder: string[];
  activeTurnPlayerId: string | null;
  clues: ImposterClueEntry[];
  votedPlayerIds: string[];
  myRole: 'crew' | 'imposter';
  myChampionId: string | null; // null if blind imposter (until ROUND_RESULT)
  myReady: boolean;
  readyPlayerIds: string[];
  // Populated only on IMPOSTER_GUESS / ROUND_RESULT:
  accusedPlayerId: string | null;
  // Populated ONLY on ROUND_RESULT:
  secretChampionId: string | null;
  imposterIds: string[] | null;
  votesByVoter: Record<string, string> | null;
  winner: 'crew' | 'imposter' | 'chaos' | null;
  roundTwist: 'normal' | 'all-imposters' | 'no-imposters' | null;
  imposterLastGuessChampId: string | null;
  imposterGuessByPlayerId: string | null;
}

// ---------------- Wavelength View & Actions ----------------
export interface WavelengthView {
  kind: 'wavelength';
  phase: 'PSYCHIC_CLUE' | 'TEAM_GUESS' | 'REVEAL' | 'FINAL_PODIUM';
  roundIndex: number;
  totalRounds: number;
  psychicId: string;
  prompt: { id: string; left: string; right: string; category: string };
  clueChampionId: string | null;
  mode: 'coop' | 'competitive';
  sharedNeedle: number;
  playerNeedles: Record<string, number>;
  lockedPlayerIds: string[];
  // Only sent to Psychic during PSYCHIC_CLUE/TEAM_GUESS, and to everyone on REVEAL:
  targetCenter: number | null;
  lastRoundPoints: Record<string, number> | null;
  coopTotalScore: number;
}

// ---------------- Speed Buzzer View & Actions ----------------
export interface BuzzerClueBundle {
  stage: number; // 1..5
  region?: string;
  releaseYear?: number;
  positions?: string[];
  resource?: string;
  rangeType?: string;
  abilityIconUrl?: string;
  abilitySlot?: string;
  zoomSplashChampId?: string;
  focalX?: number;
  focalY?: number;
}

export interface SpeedBuzzerView {
  kind: 'speed-buzzer';
  phase: 'COUNTDOWN' | 'ACTIVE_ROUND' | 'ROUND_REVEAL' | 'FINAL_PODIUM';
  roundIndex: number;
  totalRounds: number;
  stageSecondsLeft: number;
  clues: BuzzerClueBundle;
  solvedPlayerIds: string[];
  roundPoints: Record<string, number>;
  mySolved: boolean;
  myLockoutUntil: number;
  // Only set when mySolved or phase === ROUND_REVEAL:
  answerChampId: string | null;
}

// ---------------- Rift Sketch View & Actions ----------------
export type SketchDrawEvent =
  | {
      type: 'stroke';
      color: string;
      size: number;
      points: Array<{ x: number; y: number }>;
    }
  | {
      type: 'fill';
      x: number;
      y: number;
      color: string;
    }
  | { type: 'undo' }
  | { type: 'clear' };

export interface SketchChatEntry {
  id: string;
  senderId: string | null;
  senderName: string;
  text: string;
  tone: 'chat' | 'close' | 'correct' | 'system';
}

export interface RiftSketchView {
  kind: 'rift-sketch';
  phase: 'WORD_PICK' | 'DRAWING' | 'ROUND_REVEAL' | 'FINAL_PODIUM';
  roundNumber: number;
  totalRounds: number;
  turnIndex: number;
  totalTurnsInRound: number;
  drawerId: string;
  secondsLeft: number;
  maskedWord: string;
  wordChoices: string[] | null; // only sent to drawer during WORD_PICK
  secretWord: string | null; // only sent to drawer, solved players, or ROUND_REVEAL
  solvedPlayerIds: string[];
  strokeLog: SketchDrawEvent[];
  chat: SketchChatEntry[];
  lastRevealWord: string | null;
}

export type PartyGameView =
  | ImposterView
  | WavelengthView
  | SpeedBuzzerView
  | RiftSketchView;

export interface SanitizedRoomState {
  roomCode: string;
  hostId: string;
  selectedGame: PartyGameId;
  settings: RoomSettings;
  inLobby: boolean;
  briefing: {
    active: boolean;
    readyPlayerIds: string[];
  };
  players: PlayerPublic[];
  gameView: PartyGameView | null;
}

// ---------------- Action & Envelope Unions ----------------
export type PartyGameAction =
  // Imposter
  | { game: 'imposter'; type: 'READY_TOGGLE' }
  | { game: 'imposter'; type: 'START_CLUES' }
  | { game: 'imposter'; type: 'SUBMIT_CLUE'; clue: string }
  | { game: 'imposter'; type: 'CAST_VOTE'; targetPlayerId: string }
  | { game: 'imposter'; type: 'IMPOSTER_GUESS_CHAMP'; champId: string }
  | { game: 'imposter'; type: 'NEXT_ROUND' }
  // Wavelength
  | { game: 'wavelength'; type: 'SUBMIT_CLUE'; champId: string }
  | { game: 'wavelength'; type: 'MOVE_NEEDLE'; value: number }
  | { game: 'wavelength'; type: 'LOCK_GUESS'; value: number }
  | { game: 'wavelength'; type: 'NEXT_ROUND' }
  // Speed Buzzer
  | { game: 'speed-buzzer'; type: 'SUBMIT_GUESS'; champId: string }
  // Rift Sketch
  | { game: 'rift-sketch'; type: 'PICK_WORD'; word: string }
  | { game: 'rift-sketch'; type: 'DRAW_EVENT'; event: SketchDrawEvent }
  | { game: 'rift-sketch'; type: 'SUBMIT_CHAT'; text: string };

export type ClientMessage =
  | { type: 'CREATE_ROOM'; nickname: string; avatarChampId: string; gameId?: PartyGameId }
  | { type: 'JOIN_ROOM'; roomCode: string; nickname: string; avatarChampId: string }
  | { type: 'RECONNECT'; roomCode: string; sessionToken: string }
  | { type: 'LEAVE_ROOM' }
  | { type: 'KEEP_ALIVE' }
  | { type: 'PING' }
  | { type: 'SELECT_GAME'; gameId: PartyGameId }
  | { type: 'UPDATE_SETTINGS'; settings: Partial<RoomSettings> }
  | { type: 'UPDATE_AVATAR'; avatarChampId: string }
  | { type: 'START_GAME'; skipBriefing?: boolean }
  | { type: 'BRIEFING_READY' }
  | { type: 'SKIP_BRIEFING' }
  | { type: 'RETURN_TO_LOBBY' }
  | { type: 'KICK_PLAYER'; targetPlayerId: string }
  | { type: 'GAME_ACTION'; action: PartyGameAction };

export type ServerMessage =
  | { type: 'WELCOME'; roomCode: string; playerId: string; sessionToken: string }
  | { type: 'ROOM_STATE'; state: SanitizedRoomState }
  | { type: 'SKETCH_CANVAS_EVENT'; event: SketchDrawEvent }
  | { type: 'IDLE_WARNING'; secondsRemaining: number }
  | { type: 'ROOM_CLOSED'; reason: string }
  | { type: 'ERROR'; message: string }
  | { type: 'PONG' };
