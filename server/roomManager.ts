import crypto from 'node:crypto';
import type { WebSocket } from 'ws';
import {
  DEFAULT_ROOM_SETTINGS,
  WS_CLOSE_IDLE_TIMEOUT,
  WS_CLOSE_KICKED,
  WS_CLOSE_ROOM_CLOSED,
  type ClientMessage,
  type PartyGameView,
  type PlayerPublic,
  type RoomSettings,
  type SanitizedRoomState,
  type ServerMessage,
  type SketchDrawEvent,
} from '../src/shared/partyProtocol';
import type { PartyGameId } from '../src/types/game';
import { SERVER_CHAMPIONS_BY_ID } from './dataLoader';
import { ImposterEngine } from './games/imposterEngine';
import { RiftSketchEngine } from './games/riftSketchEngine';
import { SpeedBuzzerEngine } from './games/speedBuzzerEngine';
import { WavelengthEngine } from './games/wavelengthEngine';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_PLAYERS = 8;

type AnyEngine =
  | ImposterEngine
  | WavelengthEngine
  | SpeedBuzzerEngine
  | RiftSketchEngine;

interface PlayerSlot {
  id: string;
  sessionToken: string;
  nickname: string;
  avatarChampId: string;
  score: number;
  connected: boolean;
  disconnectedAt: number | null;
  ws: WebSocket | null;
}

interface Room {
  code: string;
  hostId: string;
  selectedGame: PartyGameId;
  settings: RoomSettings;
  players: PlayerSlot[];
  engine: AnyEngine | null;
  briefingActive: boolean;
  briefingReadyIds: Set<string>;
  lastActivityAt: number;
  idleWarned: boolean;
  allDisconnectedAt: number | null;
}

export interface RoomManagerOptions {
  sweepIntervalMs?: number;
  multiWarnMs?: number;
  multiCloseMs?: number;
  soloWarnMs?: number;
  soloCloseMs?: number;
  allDisconnectedCloseMs?: number;
  disconnectGraceMs?: number;
}

interface SocketBinding {
  roomCode: string;
  playerId: string;
}

export class RoomManager {
  private rooms = new Map<string, Room>();
  private socketBindings = new WeakMap<WebSocket, SocketBinding>();
  private sweepTimer: ReturnType<typeof setInterval>;

  private readonly sweepIntervalMs: number;
  private readonly multiWarnMs: number;
  private readonly multiCloseMs: number;
  private readonly soloWarnMs: number;
  private readonly soloCloseMs: number;
  private readonly allDisconnectedCloseMs: number;
  private readonly disconnectGraceMs: number;

  constructor(options: RoomManagerOptions = {}) {
    this.sweepIntervalMs = options.sweepIntervalMs ?? 30_000;
    this.multiWarnMs = options.multiWarnMs ?? 12 * 60_000;
    this.multiCloseMs = options.multiCloseMs ?? 15 * 60_000;
    this.soloWarnMs = options.soloWarnMs ?? 7 * 60_000;
    this.soloCloseMs = options.soloCloseMs ?? 10 * 60_000;
    this.allDisconnectedCloseMs = options.allDisconnectedCloseMs ?? 2 * 60_000;
    this.disconnectGraceMs = options.disconnectGraceMs ?? 90_000;

    this.sweepTimer = setInterval(() => this.sweepRooms(), this.sweepIntervalMs);
    this.sweepTimer.unref?.();
  }

  public getRoomCount(): number {
    return this.rooms.size;
  }

  private generateCode(): string {
    for (let attempt = 0; attempt < 50; attempt += 1) {
      let code = '';
      for (let i = 0; i < 4; i += 1) {
        code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
      }
      if (!this.rooms.has(code)) return code;
    }
    return crypto.randomBytes(2).toString('hex').toUpperCase();
  }

  private send(ws: WebSocket | null, msg: ServerMessage): void {
    if (!ws || ws.readyState !== 1) return;
    ws.send(JSON.stringify(msg));
  }

  private sendError(ws: WebSocket, message: string): void {
    this.send(ws, { type: 'ERROR', message });
  }

  private touchActivity(room: Room): void {
    room.lastActivityAt = Date.now();
    room.idleWarned = false;
  }

  private buildStateForPlayer(room: Room, playerId: string): SanitizedRoomState {
    const players: PlayerPublic[] = room.players.map((p) => ({
      id: p.id,
      nickname: p.nickname,
      avatarChampId: p.avatarChampId,
      isHost: p.id === room.hostId,
      connected: p.connected,
      score: p.score,
    }));

    const gameView: PartyGameView | null = room.engine
      ? room.engine.getView(playerId)
      : null;

    return {
      roomCode: room.code,
      hostId: room.hostId,
      selectedGame: room.selectedGame,
      settings: room.settings,
      inLobby: room.engine === null && !room.briefingActive,
      briefing: {
        active: room.briefingActive,
        readyPlayerIds: Array.from(room.briefingReadyIds),
      },
      players,
      gameView,
    };
  }

  private broadcastState(room: Room): void {
    for (const p of room.players) {
      if (p.connected && p.ws) {
        this.send(p.ws, {
          type: 'ROOM_STATE',
          state: this.buildStateForPlayer(room, p.id),
        });
      }
    }
  }

  private broadcastMessage(room: Room, msg: ServerMessage): void {
    for (const p of room.players) {
      if (p.connected && p.ws) {
        this.send(p.ws, msg);
      }
    }
  }

  private sanitizeNickname(raw: string): string {
    const cleaned = String(raw || '').trim().slice(0, 18);
    return cleaned || 'Summoner';
  }

  public handleMessage(ws: WebSocket, raw: string): void {
    let msg: ClientMessage;
    try {
      msg = JSON.parse(raw) as ClientMessage;
    } catch {
      this.sendError(ws, 'Invalid message format');
      return;
    }

    if (msg.type === 'PING') {
      // Heartbeat intentionally does NOT touch room.lastActivityAt
      this.send(ws, { type: 'PONG' });
      return;
    }

    if (msg.type === 'CREATE_ROOM') {
      this.detachSocket(ws);
      const code = this.generateCode();
      const playerId = crypto.randomUUID().slice(0, 8);
      const sessionToken = crypto.randomUUID();

      const slot: PlayerSlot = {
        id: playerId,
        sessionToken,
        nickname: this.sanitizeNickname(msg.nickname),
        avatarChampId: msg.avatarChampId || 'Ahri',
        score: 0,
        connected: true,
        disconnectedAt: null,
        ws,
      };

      const room: Room = {
        code,
        hostId: playerId,
        selectedGame: msg.gameId ?? 'imposter',
        settings: { ...DEFAULT_ROOM_SETTINGS },
        players: [slot],
        engine: null,
        briefingActive: false,
        briefingReadyIds: new Set(),
        lastActivityAt: Date.now(),
        idleWarned: false,
        allDisconnectedAt: null,
      };

      this.rooms.set(code, room);
      this.socketBindings.set(ws, { roomCode: code, playerId });
      this.send(ws, { type: 'WELCOME', roomCode: code, playerId, sessionToken });
      this.broadcastState(room);
      return;
    }

    if (msg.type === 'JOIN_ROOM') {
      const code = String(msg.roomCode || '').trim().toUpperCase();
      const room = this.rooms.get(code);
      if (!room) {
        this.sendError(ws, `Room "${code}" not found.`);
        return;
      }
      if (room.players.length >= MAX_PLAYERS) {
        this.sendError(ws, 'Room is full (max 8 players).');
        return;
      }

      this.detachSocket(ws);
      const playerId = crypto.randomUUID().slice(0, 8);
      const sessionToken = crypto.randomUUID();
      const slot: PlayerSlot = {
        id: playerId,
        sessionToken,
        nickname: this.sanitizeNickname(msg.nickname),
        avatarChampId: msg.avatarChampId || 'Jinx',
        score: 0,
        connected: true,
        disconnectedAt: null,
        ws,
      };
      room.players.push(slot);
      room.allDisconnectedAt = null;
      this.touchActivity(room);

      this.socketBindings.set(ws, { roomCode: code, playerId });
      this.send(ws, { type: 'WELCOME', roomCode: code, playerId, sessionToken });
      this.broadcastState(room);
      return;
    }

    if (msg.type === 'RECONNECT') {
      const code = String(msg.roomCode || '').trim().toUpperCase();
      const room = this.rooms.get(code);
      if (!room) {
        this.sendError(ws, 'Room expired or closed.');
        return;
      }
      const slot = room.players.find((p) => p.sessionToken === msg.sessionToken);
      if (!slot) {
        this.sendError(ws, 'Session no longer valid.');
        return;
      }

      if (slot.ws && slot.ws !== ws) {
        try {
          slot.ws.close(1000, 'Replaced by reconnect');
        } catch {
          // ignore
        }
      }
      slot.ws = ws;
      slot.connected = true;
      slot.disconnectedAt = null;
      room.allDisconnectedAt = null;
      this.touchActivity(room);

      this.socketBindings.set(ws, { roomCode: code, playerId: slot.id });
      this.send(ws, {
        type: 'WELCOME',
        roomCode: code,
        playerId: slot.id,
        sessionToken: slot.sessionToken,
      });
      this.broadcastState(room);
      return;
    }

    const binding = this.socketBindings.get(ws);
    if (!binding) {
      this.sendError(ws, 'Not joined to a room.');
      return;
    }
    const room = this.rooms.get(binding.roomCode);
    if (!room) {
      this.sendError(ws, 'Room no longer exists.');
      return;
    }

    const playerId = binding.playerId;
    const isHost = room.hostId === playerId;
    this.touchActivity(room);

    if (msg.type === 'KEEP_ALIVE') {
      this.broadcastState(room);
      return;
    }

    if (msg.type === 'LEAVE_ROOM') {
      this.removePlayer(room, playerId);
      this.socketBindings.delete(ws);
      try {
        ws.close(1000, 'Left room');
      } catch {
        // ignore
      }
      return;
    }

    if (msg.type === 'SELECT_GAME') {
      if (!isHost || room.engine !== null) return;
      room.selectedGame = msg.gameId;
      this.broadcastState(room);
      return;
    }

    if (msg.type === 'UPDATE_SETTINGS') {
      if (!isHost || room.engine !== null) return;
      room.settings = { ...room.settings, ...msg.settings };
      this.broadcastState(room);
      return;
    }

    if (msg.type === 'UPDATE_AVATAR') {
      if (!SERVER_CHAMPIONS_BY_ID.has(msg.avatarChampId)) return;
      const slot = room.players.find((p) => p.id === playerId);
      if (!slot) return;
      slot.avatarChampId = msg.avatarChampId;
      this.broadcastState(room);
      return;
    }

    if (msg.type === 'KICK_PLAYER') {
      if (!isHost || msg.targetPlayerId === playerId) return;
      const target = room.players.find((p) => p.id === msg.targetPlayerId);
      if (!target) return;
      if (target.ws) {
        this.socketBindings.delete(target.ws);
        this.send(target.ws, {
          type: 'ROOM_CLOSED',
          reason: 'You were removed by the host.',
        });
        try {
          target.ws.close(WS_CLOSE_KICKED, 'Kicked by host');
        } catch {
          // ignore
        }
      }
      this.removePlayer(room, msg.targetPlayerId);
      return;
    }

    if (msg.type === 'START_GAME') {
      if (!isHost) return;
      if (room.settings.showBriefing && !msg.skipBriefing) {
        room.engine?.destroy();
        room.engine = null;
        for (const p of room.players) p.score = 0;
        room.briefingActive = true;
        room.briefingReadyIds.clear();
        this.broadcastState(room);
        return;
      }
      room.briefingActive = false;
      room.briefingReadyIds.clear();
      this.startSelectedGame(room);
      this.broadcastState(room);
      return;
    }

    if (msg.type === 'BRIEFING_READY') {
      if (!room.briefingActive) return;
      if (room.briefingReadyIds.has(playerId)) {
        room.briefingReadyIds.delete(playerId);
      } else {
        room.briefingReadyIds.add(playerId);
      }
      const connectedPlayers = room.players.filter((p) => p.connected);
      const allReady =
        connectedPlayers.length > 0 &&
        connectedPlayers.every((p) => room.briefingReadyIds.has(p.id));
      if (allReady) {
        room.briefingActive = false;
        room.briefingReadyIds.clear();
        this.startSelectedGame(room);
      }
      this.broadcastState(room);
      return;
    }

    if (msg.type === 'SKIP_BRIEFING') {
      if (!isHost || !room.briefingActive) return;
      room.briefingActive = false;
      room.briefingReadyIds.clear();
      this.startSelectedGame(room);
      this.broadcastState(room);
      return;
    }

    if (msg.type === 'RETURN_TO_LOBBY') {
      if (!isHost) return;
      room.engine?.destroy();
      room.engine = null;
      room.briefingActive = false;
      room.briefingReadyIds.clear();
      for (const p of room.players) p.score = 0;
      this.broadcastState(room);
      return;
    }

    if (msg.type === 'GAME_ACTION') {
      room.engine?.handleAction(playerId, msg.action, isHost);
    }
  }

  private startSelectedGame(room: Room): void {
    room.engine?.destroy();
    for (const p of room.players) p.score = 0;

    const callbacks = {
      broadcastState: () => this.broadcastState(room),
      awardScore: (pid: string, delta: number) => {
        const slot = room.players.find((p) => p.id === pid);
        if (slot) slot.score += delta;
      },
      getPlayerIds: () => room.players.map((p) => p.id),
      getPlayerName: (pid: string) =>
        room.players.find((p) => p.id === pid)?.nickname ?? 'Player',
      broadcastCanvasEvent: (event: SketchDrawEvent, exceptId?: string) => {
        for (const p of room.players) {
          if (p.id !== exceptId && p.connected && p.ws) {
            this.send(p.ws, { type: 'SKETCH_CANVAS_EVENT', event });
          }
        }
      },
      sendDirectNotice: (pid: string) => {
        const slot = room.players.find((p) => p.id === pid);
        if (slot?.connected && slot.ws) {
          this.send(slot.ws, {
            type: 'ROOM_STATE',
            state: this.buildStateForPlayer(room, pid),
          });
        }
      },
    };

    switch (room.selectedGame) {
      case 'imposter':
        room.engine = new ImposterEngine(room.settings, callbacks);
        break;
      case 'wavelength':
        room.engine = new WavelengthEngine(room.settings, callbacks);
        break;
      case 'speed-buzzer':
        room.engine = new SpeedBuzzerEngine(room.settings, callbacks);
        break;
      case 'rift-sketch':
        room.engine = new RiftSketchEngine(room.settings, callbacks);
        break;
    }
  }

  public handleDisconnect(ws: WebSocket): void {
    this.detachSocket(ws);
  }

  private detachSocket(ws: WebSocket): void {
    const binding = this.socketBindings.get(ws);
    if (!binding) return;
    this.socketBindings.delete(ws);

    const room = this.rooms.get(binding.roomCode);
    if (!room) return;
    const slot = room.players.find((p) => p.id === binding.playerId);
    if (!slot || slot.ws !== ws) return;

    slot.connected = false;
    slot.ws = null;
    slot.disconnectedAt = Date.now();

    if (room.players.every((p) => !p.connected)) {
      room.allDisconnectedAt = Date.now();
    } else if (room.hostId === slot.id) {
      const nextHost = room.players.find((p) => p.connected);
      if (nextHost) room.hostId = nextHost.id;
    }
    this.broadcastState(room);
  }

  private removePlayer(room: Room, playerId: string): void {
    room.players = room.players.filter((p) => p.id !== playerId);
    room.briefingReadyIds.delete(playerId);
    room.engine?.onPlayerRemoved(playerId);

    if (room.players.length === 0) {
      this.closeRoom(room, 'Room empty', WS_CLOSE_ROOM_CLOSED);
      return;
    }

    if (room.hostId === playerId) {
      const nextHost =
        room.players.find((p) => p.connected) ?? room.players[0];
      if (nextHost) room.hostId = nextHost.id;
    }

    if (room.players.every((p) => !p.connected) && !room.allDisconnectedAt) {
      room.allDisconnectedAt = Date.now();
    }

    if (room.briefingActive) {
      const connectedPlayers = room.players.filter((p) => p.connected);
      if (
        connectedPlayers.length > 0 &&
        connectedPlayers.every((p) => room.briefingReadyIds.has(p.id))
      ) {
        room.briefingActive = false;
        room.briefingReadyIds.clear();
        this.startSelectedGame(room);
      }
    }

    this.broadcastState(room);
  }

  private closeRoom(room: Room, reason: string, closeCode: number): void {
    room.engine?.destroy();
    room.engine = null;
    room.briefingActive = false;
    room.briefingReadyIds.clear();
    for (const p of room.players) {
      if (p.ws) {
        this.socketBindings.delete(p.ws);
        this.send(p.ws, { type: 'ROOM_CLOSED', reason });
        try {
          p.ws.close(closeCode, reason);
        } catch {
          // ignore
        }
        p.ws = null;
      }
    }
    this.rooms.delete(room.code);
  }

  public sweepRooms(now = Date.now()): void {
    for (const room of Array.from(this.rooms.values())) {
      // Remove disconnected players past grace window
      const expiredDisconnected = room.players.filter(
        (p) =>
          !p.connected &&
          p.disconnectedAt !== null &&
          now - p.disconnectedAt >= this.disconnectGraceMs
      );
      if (expiredDisconnected.length > 0 && room.players.some((p) => p.connected)) {
        for (const p of expiredDisconnected) {
          this.removePlayer(room, p.id);
        }
        if (!this.rooms.has(room.code)) continue;
      }

      // Close if all players disconnected beyond threshold
      if (
        room.allDisconnectedAt !== null &&
        now - room.allDisconnectedAt >= this.allDisconnectedCloseMs
      ) {
        this.closeRoom(
          room,
          'Room closed after all players disconnected.',
          WS_CLOSE_IDLE_TIMEOUT
        );
        continue;
      }

      const idleMs = now - room.lastActivityAt;
      const isSoloLobby = room.players.length <= 1 && room.engine === null;
      const warnMs = isSoloLobby ? this.soloWarnMs : this.multiWarnMs;
      const closeMs = isSoloLobby ? this.soloCloseMs : this.multiCloseMs;

      if (idleMs >= closeMs) {
        this.closeRoom(
          room,
          'Room closed due to inactivity.',
          WS_CLOSE_IDLE_TIMEOUT
        );
        continue;
      }

      if (!room.idleWarned && idleMs >= warnMs) {
        room.idleWarned = true;
        const secondsRemaining = Math.max(
          5,
          Math.ceil((closeMs - idleMs) / 1000)
        );
        this.broadcastMessage(room, {
          type: 'IDLE_WARNING',
          secondsRemaining,
        });
      }
    }
  }

  public destroy(): void {
    clearInterval(this.sweepTimer);
    for (const room of Array.from(this.rooms.values())) {
      this.closeRoom(room, 'Server shutting down', WS_CLOSE_ROOM_CLOSED);
    }
  }
}
