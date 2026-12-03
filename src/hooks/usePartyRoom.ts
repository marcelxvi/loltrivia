import { useCallback, useEffect, useRef, useState } from 'react';
import {
  WS_CLOSE_IDLE_TIMEOUT,
  WS_CLOSE_KICKED,
  WS_CLOSE_ROOM_CLOSED,
  type ClientMessage,
  type PartyGameAction,
  type RoomSettings,
  type SanitizedRoomState,
  type ServerMessage,
  type SketchDrawEvent,
} from '../shared/partyProtocol';
import type { PartyGameId } from '../types/game';

const SESSION_KEY = 'leagueparty_party_session_v1';

interface StoredSession {
  roomCode: string;
  sessionToken: string;
}

function readStoredSession(): StoredSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredSession>;
    if (parsed.roomCode && parsed.sessionToken) {
      return { roomCode: parsed.roomCode, sessionToken: parsed.sessionToken };
    }
  } catch {
    // ignore
  }
  return null;
}

function saveStoredSession(session: StoredSession | null): void {
  try {
    if (!session) sessionStorage.removeItem(SESSION_KEY);
    else sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // ignore
  }
}

export type ConnectionStatus =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'reconnecting';

export function usePartyRoom(initialCode?: string) {
  const [status, setStatus] = useState<ConnectionStatus>('disconnected');
  const [roomState, setRoomState] = useState<SanitizedRoomState | null>(null);
  const [myPlayerId, setMyPlayerId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [closedReason, setClosedReason] = useState<string | null>(null);
  const [idleWarningSeconds, setIdleWarningSeconds] = useState<number | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const manualCloseRef = useRef(false);
  const sessionRef = useRef<StoredSession | null>(readStoredSession());
  const reconnectTimerRef = useRef<number | null>(null);
  const pingTimerRef = useRef<number | null>(null);
  const pendingConnectMsgRef = useRef<ClientMessage | null>(null);
  const canvasSubscribersRef = useRef<Set<(ev: SketchDrawEvent) => void>>(
    new Set()
  );

  const clearTimers = useCallback(() => {
    if (reconnectTimerRef.current !== null) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (pingTimerRef.current !== null) {
      window.clearInterval(pingTimerRef.current);
      pingTimerRef.current = null;
    }
  }, []);

  const sendRaw = useCallback((msg: ClientMessage) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }, []);

  const openSocket = useCallback(
    (initialMsg: ClientMessage, isReconnect = false) => {
      clearTimers();
      manualCloseRef.current = false;
      pendingConnectMsgRef.current = initialMsg;
      setErrorMsg(null);
      if (!isReconnect) setClosedReason(null);
      setStatus(isReconnect ? 'reconnecting' : 'connecting');

      if (wsRef.current) {
        try {
          wsRef.current.onclose = null;
          wsRef.current.close(1000, 'Reopening');
        } catch {
          // ignore
        }
      }

      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        setStatus('connected');
        const msg = pendingConnectMsgRef.current;
        if (msg) {
          ws.send(JSON.stringify(msg));
          pendingConnectMsgRef.current = null;
        }
        pingTimerRef.current = window.setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'PING' }));
          }
        }, 25_000);
      };

      ws.onmessage = (event) => {
        let msg: ServerMessage;
        try {
          msg = JSON.parse(String(event.data)) as ServerMessage;
        } catch {
          return;
        }

        if (msg.type === 'PONG') return;

        if (msg.type === 'WELCOME') {
          setMyPlayerId(msg.playerId);
          const stored = { roomCode: msg.roomCode, sessionToken: msg.sessionToken };
          sessionRef.current = stored;
          saveStoredSession(stored);
          window.location.hash = `#party/${msg.roomCode}`;
          return;
        }

        if (msg.type === 'ROOM_STATE') {
          setRoomState(msg.state);
          setErrorMsg(null);
          return;
        }

        if (msg.type === 'SKETCH_CANVAS_EVENT') {
          for (const sub of canvasSubscribersRef.current) {
            sub(msg.event);
          }
          return;
        }

        if (msg.type === 'IDLE_WARNING') {
          setIdleWarningSeconds(msg.secondsRemaining);
          return;
        }

        if (msg.type === 'ROOM_CLOSED') {
          setClosedReason(msg.reason);
          setIdleWarningSeconds(null);
          setRoomState(null);
          setMyPlayerId(null);
          sessionRef.current = null;
          saveStoredSession(null);
          return;
        }

        if (msg.type === 'ERROR') {
          setErrorMsg(msg.message);
        }
      };

      ws.onclose = (ev) => {
        clearTimers();
        if (wsRef.current === ws) wsRef.current = null;

        const nonRecoverable =
          manualCloseRef.current ||
          ev.code === 1000 ||
          ev.code === WS_CLOSE_IDLE_TIMEOUT ||
          ev.code === WS_CLOSE_ROOM_CLOSED ||
          ev.code === WS_CLOSE_KICKED;

        if (nonRecoverable) {
          setStatus('disconnected');
          if (
            ev.code === WS_CLOSE_IDLE_TIMEOUT ||
            ev.code === WS_CLOSE_ROOM_CLOSED ||
            ev.code === WS_CLOSE_KICKED
          ) {
            sessionRef.current = null;
            saveStoredSession(null);
            setRoomState(null);
            setMyPlayerId(null);
            if (!closedReason) {
              setClosedReason(
                ev.reason || 'Party session ended.'
              );
            }
          }
          return;
        }

        const stored = sessionRef.current;
        if (stored) {
          setStatus('reconnecting');
          reconnectTimerRef.current = window.setTimeout(() => {
            openSocket(
              {
                type: 'RECONNECT',
                roomCode: stored.roomCode,
                sessionToken: stored.sessionToken,
              },
              true
            );
          }, 1500);
        } else {
          setStatus('disconnected');
        }
      };
    },
    [clearTimers, closedReason]
  );

  // Restore active session automatically only if URL matches stored roomCode
  useEffect(() => {
    const stored = readStoredSession();
    if (
      stored &&
      initialCode &&
      stored.roomCode.toUpperCase() === initialCode.toUpperCase()
    ) {
      openSocket(
        {
          type: 'RECONNECT',
          roomCode: stored.roomCode,
          sessionToken: stored.sessionToken,
        },
        true
      );
    }
    return () => {
      manualCloseRef.current = true;
      clearTimers();
      if (wsRef.current) {
        try {
          wsRef.current.onclose = null;
          wsRef.current.close(1000, 'Unmounted');
        } catch {
          // ignore
        }
        wsRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const createRoom = useCallback(
    (nickname: string, avatarChampId: string, gameId?: PartyGameId) => {
      openSocket({ type: 'CREATE_ROOM', nickname, avatarChampId, gameId });
    },
    [openSocket]
  );

  const joinRoom = useCallback(
    (roomCode: string, nickname: string, avatarChampId: string) => {
      openSocket({
        type: 'JOIN_ROOM',
        roomCode: roomCode.trim().toUpperCase(),
        nickname,
        avatarChampId,
      });
    },
    [openSocket]
  );

  const leaveRoom = useCallback(() => {
    manualCloseRef.current = true;
    clearTimers();
    sendRaw({ type: 'LEAVE_ROOM' });
    sessionRef.current = null;
    saveStoredSession(null);
    if (wsRef.current) {
      try {
        wsRef.current.close(1000, 'Left room');
      } catch {
        // ignore
      }
      wsRef.current = null;
    }
    setRoomState(null);
    setMyPlayerId(null);
    setIdleWarningSeconds(null);
    setStatus('disconnected');
  }, [clearTimers, sendRaw]);

  const sendKeepAlive = useCallback(() => {
    setIdleWarningSeconds(null);
    sendRaw({ type: 'KEEP_ALIVE' });
  }, [sendRaw]);

  const selectGame = useCallback(
    (gameId: PartyGameId) => sendRaw({ type: 'SELECT_GAME', gameId }),
    [sendRaw]
  );

  const updateSettings = useCallback(
    (settings: Partial<RoomSettings>) =>
      sendRaw({ type: 'UPDATE_SETTINGS', settings }),
    [sendRaw]
  );

  const updateAvatar = useCallback(
    (avatarChampId: string) =>
      sendRaw({ type: 'UPDATE_AVATAR', avatarChampId }),
    [sendRaw]
  );

  const startGame = useCallback(() => sendRaw({ type: 'START_GAME' }), [sendRaw]);

  const toggleBriefingReady = useCallback(
    () => sendRaw({ type: 'BRIEFING_READY' }),
    [sendRaw]
  );

  const skipBriefing = useCallback(
    () => sendRaw({ type: 'SKIP_BRIEFING' }),
    [sendRaw]
  );

  const returnToLobby = useCallback(
    () => sendRaw({ type: 'RETURN_TO_LOBBY' }),
    [sendRaw]
  );

  const kickPlayer = useCallback(
    (targetPlayerId: string) =>
      sendRaw({ type: 'KICK_PLAYER', targetPlayerId }),
    [sendRaw]
  );

  const sendGameAction = useCallback(
    (action: PartyGameAction) => sendRaw({ type: 'GAME_ACTION', action }),
    [sendRaw]
  );

  const subscribeCanvasEvents = useCallback(
    (handler: (ev: SketchDrawEvent) => void) => {
      canvasSubscribersRef.current.add(handler);
      return () => {
        canvasSubscribersRef.current.delete(handler);
      };
    },
    []
  );

  return {
    status,
    roomState,
    myPlayerId,
    errorMsg,
    closedReason,
    idleWarningSeconds,
    createRoom,
    joinRoom,
    leaveRoom,
    sendKeepAlive,
    selectGame,
    updateSettings,
    updateAvatar,
    startGame,
    toggleBriefingReady,
    skipBriefing,
    returnToLobby,
    kickPlayer,
    sendGameAction,
    subscribeCanvasEvents,
  };
}
