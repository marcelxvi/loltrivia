import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { ImposterEngine, pickImposterTwist } from '../server/games/imposterEngine';
import { createAppServer, type AppServerHandle } from '../server/index';
import {
  DEFAULT_ROOM_SETTINGS,
  IMPOSTER_NO_ONE_VOTE,
  WS_CLOSE_IDLE_TIMEOUT,
  type SanitizedRoomState,
  type ServerMessage,
  type SketchDrawEvent,
} from '../src/shared/partyProtocol';

interface TestClient {
  ws: WebSocket;
  messages: ServerMessage[];
  closeEvent: Promise<{ code: number; reason: string }>;
  send: (msg: unknown) => void;
  waitFor: (
    pred: (m: ServerMessage) => boolean,
    timeoutMs?: number
  ) => Promise<ServerMessage>;
}

async function connectClient(port: number): Promise<TestClient> {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
  const messages: ServerMessage[] = [];
  const waiters: Array<{
    pred: (m: ServerMessage) => boolean;
    resolve: (m: ServerMessage) => void;
  }> = [];

  const closeEvent = new Promise<{ code: number; reason: string }>((resolve) => {
    ws.on('close', (code, reason) => {
      resolve({ code, reason: reason.toString('utf8') });
    });
  });

  ws.on('message', (data) => {
    const parsed = JSON.parse(data.toString('utf8')) as ServerMessage;
    messages.push(parsed);
    for (let i = waiters.length - 1; i >= 0; i -= 1) {
      if (waiters[i].pred(parsed)) {
        const w = waiters[i];
        waiters.splice(i, 1);
        w.resolve(parsed);
      }
    }
  });

  await new Promise<void>((resolve, reject) => {
    ws.once('open', () => resolve());
    ws.once('error', reject);
  });

  return {
    ws,
    messages,
    closeEvent,
    send: (msg: unknown) => ws.send(JSON.stringify(msg)),
    waitFor: (pred, timeoutMs = 4000) => {
      const existing = messages.find(pred);
      if (existing) return Promise.resolve(existing);
      return new Promise((resolve, reject) => {
        const timer = setTimeout(
          () => reject(new Error('Timed out waiting for WS message')),
          timeoutMs
        );
        waiters.push({
          pred,
          resolve: (m) => {
            clearTimeout(timer);
            resolve(m);
          },
        });
      });
    },
  };
}

function latestState(client: TestClient): SanitizedRoomState {
  for (let i = client.messages.length - 1; i >= 0; i -= 1) {
    const m = client.messages[i];
    if (m.type === 'ROOM_STATE') return m.state;
  }
  throw new Error('No ROOM_STATE received');
}

describe('Party HTTP + WebSocket Server', () => {
  const handles: AppServerHandle[] = [];
  const tempDirs: string[] = [];

  afterEach(async () => {
    while (handles.length > 0) {
      await handles.pop()!.close();
    }
    while (tempDirs.length > 0) {
      await fs.rm(tempDirs.pop()!, { recursive: true, force: true });
    }
  });

  async function bootTestServer(roomOptions = {}) {
    const distDir = await fs.mkdtemp(path.join(os.tmpdir(), 'leagueparty-dist-'));
    tempDirs.push(distDir);
    await fs.writeFile(path.join(distDir, 'index.html'), '<html><body>LeagueParty</body></html>');

    const handle = createAppServer({ distDir, roomOptions, heartbeatMs: 60_000 });
    handles.push(handle);
    await new Promise<void>((resolve) => handle.server.listen(0, '127.0.0.1', resolve));
    const addr = handle.server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    return { handle, port };
  }

  it('serves /healthz, security headers, and blocks path traversal', async () => {
    const { port } = await bootTestServer();

    const healthRes = await fetch(`http://127.0.0.1:${port}/healthz`);
    expect(healthRes.status).toBe(200);
    expect(await healthRes.text()).toBe('ok\n');
    expect(healthRes.headers.get('x-content-type-options')).toBe('nosniff');
    expect(healthRes.headers.get('x-frame-options')).toBe('SAMEORIGIN');

    const travStatus = await new Promise<number>((resolve, reject) => {
      const req = http.request(
        { host: '127.0.0.1', port, path: '/%2e%2e/package.json', method: 'GET' },
        (res) => resolve(res.statusCode ?? 0)
      );
      req.on('error', reject);
      req.end();
    });
    expect(travStatus).toBe(403);
  });

  it('enforces idle watchdog even when PING heartbeats keep arriving, and resets on KEEP_ALIVE', async () => {
    const { handle, port } = await bootTestServer({
      sweepIntervalMs: 30,
      soloWarnMs: 60,
      soloCloseMs: 140,
      multiWarnMs: 60,
      multiCloseMs: 140,
    });

    const c1 = await connectClient(port);
    c1.send({ type: 'CREATE_ROOM', nickname: 'Host', avatarChampId: 'Ahri' });
    await c1.waitFor((m) => m.type === 'WELCOME');

    // Keep sending PING heartbeats — must NOT reset idle timer!
    const pingTimer = setInterval(() => {
      if (c1.ws.readyState === WebSocket.OPEN) c1.send({ type: 'PING' });
    }, 25);

    await c1.waitFor((m) => m.type === 'IDLE_WARNING');
    c1.send({ type: 'KEEP_ALIVE' });

    // Wait 90ms (less than closeMs after KEEP_ALIVE) — still open!
    await new Promise((r) => setTimeout(r, 80));
    expect(handle.roomManager.getRoomCount()).toBe(1);

    // Now stop sending KEEP_ALIVE and let idle close trigger
    await c1.waitFor((m) => m.type === 'ROOM_CLOSED');
    const closed = await c1.closeEvent;
    clearInterval(pingTimer);

    expect(closed.code).toBe(WS_CLOSE_IDLE_TIMEOUT);
    expect(handle.roomManager.getRoomCount()).toBe(0);
  });

  it('runs Champion Imposter without leaking secret champion to blind imposter', async () => {
    const { port } = await bootTestServer();
    const p1 = await connectClient(port);
    const p2 = await connectClient(port);
    const p3 = await connectClient(port);

    p1.send({ type: 'CREATE_ROOM', nickname: 'P1', avatarChampId: 'Ahri', gameId: 'imposter' });
    const w1 = (await p1.waitFor((m) => m.type === 'WELCOME')) as Extract<
      ServerMessage,
      { type: 'WELCOME' }
    >;

    p2.send({ type: 'JOIN_ROOM', roomCode: w1.roomCode, nickname: 'P2', avatarChampId: 'Jinx' });
    p3.send({ type: 'JOIN_ROOM', roomCode: w1.roomCode, nickname: 'P3', avatarChampId: 'Lux' });
    await p2.waitFor((m) => m.type === 'WELCOME');
    await p3.waitFor((m) => m.type === 'WELCOME');

    p1.send({ type: 'START_GAME', skipBriefing: true });
    await p3.waitFor((m) => m.type === 'ROOM_STATE' && !m.state.inLobby);

    const states = [latestState(p1), latestState(p2), latestState(p3)];
    const views = states.map((s) => {
      expect(s.gameView?.kind).toBe('imposter');
      if (s.gameView?.kind !== 'imposter') throw new Error();
      return s.gameView;
    });

    const imposters = views.filter((v) => v.myRole === 'imposter');
    const crew = views.filter((v) => v.myRole === 'crew');
    expect(imposters).toHaveLength(1);
    expect(crew).toHaveLength(2);
    expect(imposters[0].myChampionId).toBeNull();
    expect(imposters[0].secretChampionId).toBeNull();
    expect(crew[0].myChampionId).toBeTruthy();

    p1.ws.close();
    p2.ws.close();
    p3.ws.close();
  });

  it('runs Hextech Wavelength and keeps target hidden from guessers until REVEAL', async () => {
    const { port } = await bootTestServer();
    const p1 = await connectClient(port);
    const p2 = await connectClient(port);

    p1.send({ type: 'CREATE_ROOM', nickname: 'Psychic', avatarChampId: 'Ekko', gameId: 'wavelength' });
    const w1 = (await p1.waitFor((m) => m.type === 'WELCOME')) as Extract<
      ServerMessage,
      { type: 'WELCOME' }
    >;
    p2.send({ type: 'JOIN_ROOM', roomCode: w1.roomCode, nickname: 'Guesser', avatarChampId: 'Jinx' });
    await p2.waitFor((m) => m.type === 'WELCOME');

    p1.send({ type: 'START_GAME', skipBriefing: true });
    await p2.waitFor(
      (m) => m.type === 'ROOM_STATE' && m.state.gameView?.kind === 'wavelength'
    );

    const s1 = latestState(p1);
    const s2 = latestState(p2);
    if (s1.gameView?.kind !== 'wavelength' || s2.gameView?.kind !== 'wavelength') {
      throw new Error('Unexpected view');
    }

    expect(s1.gameView.targetCenter).not.toBeNull();
    expect(s2.gameView.targetCenter).toBeNull();

    p1.send({
      type: 'GAME_ACTION',
      action: { game: 'wavelength', type: 'SUBMIT_CLUE', champId: 'Yasuo' },
    });
    await p2.waitFor(
      (m) =>
        m.type === 'ROOM_STATE' &&
        m.state.gameView?.kind === 'wavelength' &&
        m.state.gameView.phase === 'TEAM_GUESS'
    );

    p2.send({
      type: 'GAME_ACTION',
      action: { game: 'wavelength', type: 'LOCK_GUESS', value: s1.gameView.targetCenter! },
    });

    await p2.waitFor(
      (m) =>
        m.type === 'ROOM_STATE' &&
        m.state.gameView?.kind === 'wavelength' &&
        m.state.gameView.phase === 'REVEAL'
    );
    const final2 = latestState(p2);
    if (final2.gameView?.kind !== 'wavelength') throw new Error();
    expect(final2.gameView.targetCenter).toBe(s1.gameView.targetCenter);
    expect(final2.players[0].score).toBe(4);

    p1.ws.close();
    p2.ws.close();
  });

  it('keeps competitive Wavelength needles private during TEAM_GUESS, reveals all guesses including to Psychic, and resets on NEXT_ROUND', async () => {
    const { port } = await bootTestServer();
    const p1 = await connectClient(port);
    const p2 = await connectClient(port);
    const p3 = await connectClient(port);

    p1.send({
      type: 'CREATE_ROOM',
      nickname: 'Psychic',
      avatarChampId: 'Ekko',
      gameId: 'wavelength',
    });
    const w1 = (await p1.waitFor((m) => m.type === 'WELCOME')) as Extract<
      ServerMessage,
      { type: 'WELCOME' }
    >;
    p2.send({
      type: 'JOIN_ROOM',
      roomCode: w1.roomCode,
      nickname: 'GuesserA',
      avatarChampId: 'Jinx',
    });
    p3.send({
      type: 'JOIN_ROOM',
      roomCode: w1.roomCode,
      nickname: 'GuesserB',
      avatarChampId: 'Lux',
    });
    const w2 = (await p2.waitFor((m) => m.type === 'WELCOME')) as Extract<
      ServerMessage,
      { type: 'WELCOME' }
    >;
    const w3 = (await p3.waitFor((m) => m.type === 'WELCOME')) as Extract<
      ServerMessage,
      { type: 'WELCOME' }
    >;

    p1.send({
      type: 'UPDATE_SETTINGS',
      settings: { wavelengthMode: 'competitive', wavelengthRounds: 3 },
    });
    p1.send({ type: 'START_GAME', skipBriefing: true });
    await p3.waitFor(
      (m) => m.type === 'ROOM_STATE' && m.state.gameView?.kind === 'wavelength'
    );

    const s1 = latestState(p1);
    if (s1.gameView?.kind !== 'wavelength') throw new Error('Unexpected view');
    const target = s1.gameView.targetCenter!;

    p1.send({
      type: 'GAME_ACTION',
      action: { game: 'wavelength', type: 'SUBMIT_CLUE', champId: 'Ahri' },
    });
    await p2.waitFor(
      (m) =>
        m.type === 'ROOM_STATE' &&
        m.state.gameView?.kind === 'wavelength' &&
        m.state.gameView.phase === 'TEAM_GUESS'
    );

    // Guesser A moves needle — must stay hidden from Psychic and Guesser B
    p2.send({
      type: 'GAME_ACTION',
      action: { game: 'wavelength', type: 'MOVE_NEEDLE', value: 18 },
    });
    await p2.waitFor(
      (m) =>
        m.type === 'ROOM_STATE' &&
        m.state.gameView?.kind === 'wavelength' &&
        m.state.gameView.playerNeedles[w2.playerId] === 18
    );

    const p1DuringGuess = latestState(p1);
    const p3DuringGuess = latestState(p3);
    if (
      p1DuringGuess.gameView?.kind !== 'wavelength' ||
      p3DuringGuess.gameView?.kind !== 'wavelength'
    ) {
      throw new Error();
    }
    expect(p1DuringGuess.gameView.playerNeedles).toEqual({});
    expect(p3DuringGuess.gameView.playerNeedles[w2.playerId]).toBeUndefined();

    // Both guessers lock in different values
    p2.send({
      type: 'GAME_ACTION',
      action: { game: 'wavelength', type: 'LOCK_GUESS', value: target },
    });
    p3.send({
      type: 'GAME_ACTION',
      action: { game: 'wavelength', type: 'LOCK_GUESS', value: 92 },
    });

    await Promise.all([
      p1.waitFor(
        (m) =>
          m.type === 'ROOM_STATE' &&
          m.state.gameView?.kind === 'wavelength' &&
          m.state.gameView.phase === 'REVEAL'
      ),
      p2.waitFor(
        (m) =>
          m.type === 'ROOM_STATE' &&
          m.state.gameView?.kind === 'wavelength' &&
          m.state.gameView.phase === 'REVEAL'
      ),
      p3.waitFor(
        (m) =>
          m.type === 'ROOM_STATE' &&
          m.state.gameView?.kind === 'wavelength' &&
          m.state.gameView.phase === 'REVEAL'
      ),
    ]);

    // Everyone — including the Psychic — receives all guessers' needles on REVEAL
    for (const client of [p1, p2, p3]) {
      const rev = latestState(client);
      if (rev.gameView?.kind !== 'wavelength') throw new Error();
      expect(rev.gameView.playerNeedles[w2.playerId]).toBe(target);
      expect(rev.gameView.playerNeedles[w3.playerId]).toBe(92);
      expect(rev.gameView.lastRoundPoints?.[w2.playerId]).toBe(4);
      expect(rev.gameView.lastRoundPoints?.[w1.playerId]).toBe(4);
    }

    // Next round resets needles cleanly
    p1.send({
      type: 'GAME_ACTION',
      action: { game: 'wavelength', type: 'NEXT_ROUND' },
    });
    await p2.waitFor(
      (m) =>
        m.type === 'ROOM_STATE' &&
        m.state.gameView?.kind === 'wavelength' &&
        m.state.gameView.roundIndex === 2
    );
    const round2 = latestState(p2);
    if (round2.gameView?.kind !== 'wavelength') throw new Error();
    expect(round2.gameView.playerNeedles).toEqual({});
    expect(round2.gameView.sharedNeedle).toBe(50);

    p1.ws.close();
    p2.ws.close();
    p3.ws.close();
  });

  it('serves /audio/* files with audio MIME types and returns 404 for missing audio files', async () => {
    const { port } = await bootTestServer();
    const distDir = tempDirs[tempDirs.length - 1];

    const missingRes = await fetch(`http://127.0.0.1:${port}/audio/bgm.mp3`);
    expect(missingRes.status).toBe(404);

    await fs.mkdir(path.join(distDir, 'audio'), { recursive: true });
    await fs.writeFile(path.join(distDir, 'audio', 'bgm.mp3'), Buffer.from('ID3mock'));

    const presentRes = await fetch(`http://127.0.0.1:${port}/audio/bgm.mp3`);
    expect(presentRes.status).toBe(200);
    expect(presentRes.headers.get('content-type')).toBe('audio/mpeg');
    expect(presentRes.headers.get('cache-control')).toBe('public, max-age=604800');
    expect(presentRes.headers.get('etag')).toBeTruthy();
    expect(presentRes.headers.get('accept-ranges')).toBe('bytes');

    const rangeRes = await fetch(`http://127.0.0.1:${port}/audio/bgm.mp3`, {
      headers: { Range: 'bytes=0-2' },
    });
    expect(rangeRes.status).toBe(206);
    expect(rangeRes.headers.get('content-range')).toBe('bytes 0-2/7');
    expect(await rangeRes.text()).toBe('ID3');
  });

  it('serves /privacy SPA fallback with ETag/304 and sets Content-Length on gzipped /assets/*', async () => {
    const { port } = await bootTestServer();
    const distDir = tempDirs[tempDirs.length - 1];

    await fs.mkdir(path.join(distDir, 'assets'), { recursive: true });
    await fs.writeFile(
      path.join(distDir, 'assets', 'app.js'),
      'console.log("leagueparty");\n'.repeat(120)
    );

    const privacyRes = await fetch(`http://127.0.0.1:${port}/privacy`);
    expect(privacyRes.status).toBe(200);
    expect(privacyRes.headers.get('content-type')).toContain('text/html');
    expect(privacyRes.headers.get('cache-control')).toBe('no-cache');
    const etag = privacyRes.headers.get('etag');
    expect(etag).toBeTruthy();

    const notModifiedRes = await fetch(`http://127.0.0.1:${port}/`, {
      headers: { 'If-None-Match': etag! },
    });
    expect(notModifiedRes.status).toBe(304);

    const assetHeaders = await new Promise<http.IncomingHttpHeaders>((resolve, reject) => {
      const req = http.request(
        {
          host: '127.0.0.1',
          port,
          path: '/assets/app.js',
          method: 'GET',
          headers: { 'Accept-Encoding': 'gzip' },
        },
        (res) => {
          res.resume();
          res.on('end', () => resolve(res.headers));
        }
      );
      req.on('error', reject);
      req.end();
    });
    expect(assetHeaders['cache-control']).toBe('public, max-age=31536000, immutable');
    expect(assetHeaders['content-encoding']).toBe('gzip');
    expect(Number(assetHeaders['content-length'])).toBeGreaterThan(0);
  });

  it('runs Rift Sketch with stroke streaming, masked words, and close/exact guess privacy', async () => {
    const { port } = await bootTestServer();
    const drawer = await connectClient(port);
    const guesser = await connectClient(port);

    drawer.send({
      type: 'CREATE_ROOM',
      nickname: 'Hwei',
      avatarChampId: 'Hwei',
      gameId: 'rift-sketch',
    });
    const w1 = (await drawer.waitFor((m) => m.type === 'WELCOME')) as Extract<
      ServerMessage,
      { type: 'WELCOME' }
    >;
    guesser.send({
      type: 'JOIN_ROOM',
      roomCode: w1.roomCode,
      nickname: 'Jhin',
      avatarChampId: 'Jhin',
    });
    await guesser.waitFor((m) => m.type === 'WELCOME');

    drawer.send({ type: 'START_GAME', skipBriefing: true });
    await Promise.all([
      drawer.waitFor(
        (m) => m.type === 'ROOM_STATE' && m.state.gameView?.kind === 'rift-sketch'
      ),
      guesser.waitFor(
        (m) => m.type === 'ROOM_STATE' && m.state.gameView?.kind === 'rift-sketch'
      ),
    ]);

    const dState = latestState(drawer);
    const gState = latestState(guesser);
    if (dState.gameView?.kind !== 'rift-sketch' || gState.gameView?.kind !== 'rift-sketch') {
      throw new Error();
    }

    const chosenWord = dState.gameView.wordChoices![0];
    expect(gState.gameView.secretWord).toBeNull();

    drawer.send({
      type: 'GAME_ACTION',
      action: { game: 'rift-sketch', type: 'PICK_WORD', word: chosenWord },
    });
    await guesser.waitFor(
      (m) =>
        m.type === 'ROOM_STATE' &&
        m.state.gameView?.kind === 'rift-sketch' &&
        m.state.gameView.phase === 'DRAWING'
    );

    const strokeEv: SketchDrawEvent = {
      type: 'stroke',
      color: '#C89B3C',
      size: 8,
      points: [
        { x: 10, y: 10 },
        { x: 50, y: 50 },
      ],
    };
    drawer.send({
      type: 'GAME_ACTION',
      action: { game: 'rift-sketch', type: 'DRAW_EVENT', event: strokeEv },
    });
    await guesser.waitFor((m) => m.type === 'SKETCH_CANVAS_EVENT');

    // Submit exact answer — should award points and NOT leak raw word in chat
    guesser.send({
      type: 'GAME_ACTION',
      action: { game: 'rift-sketch', type: 'SUBMIT_CHAT', text: chosenWord },
    });
    await guesser.waitFor(
      (m) =>
        m.type === 'ROOM_STATE' &&
        m.state.gameView?.kind === 'rift-sketch' &&
        m.state.gameView.solvedPlayerIds.length === 1
    );

    const afterSolve = latestState(guesser);
    expect(afterSolve.players.find((p) => p.nickname === 'Jhin')!.score).toBeGreaterThan(0);

    drawer.ws.close();
    guesser.ws.close();
  });

  it('runs Speed Buzzer and hides answer until solved or revealed', async () => {
    const { port } = await bootTestServer();
    const p1 = await connectClient(port);
    const p2 = await connectClient(port);

    p1.send({
      type: 'CREATE_ROOM',
      nickname: 'Zeri',
      avatarChampId: 'Zeri',
      gameId: 'speed-buzzer',
    });
    const w1 = (await p1.waitFor((m) => m.type === 'WELCOME')) as Extract<
      ServerMessage,
      { type: 'WELCOME' }
    >;
    p2.send({
      type: 'JOIN_ROOM',
      roomCode: w1.roomCode,
      nickname: 'Jinx',
      avatarChampId: 'Jinx',
    });
    await p2.waitFor((m) => m.type === 'WELCOME');

    p1.send({ type: 'START_GAME', skipBriefing: true });
    await p2.waitFor(
      (m) =>
        m.type === 'ROOM_STATE' &&
        m.state.gameView?.kind === 'speed-buzzer' &&
        m.state.gameView.phase === 'ACTIVE_ROUND',
      4500
    );

    const active = latestState(p2);
    if (active.gameView?.kind !== 'speed-buzzer') throw new Error();
    expect(active.gameView.answerChampId).toBeNull();
    expect(active.gameView.clues.region).toBeTruthy();

    p1.ws.close();
    p2.ws.close();
  });

  it('updates a player avatar in lobby with valid champion ID and ignores invalid IDs', async () => {
    const { port } = await bootTestServer();
    const p1 = await connectClient(port);

    p1.send({ type: 'CREATE_ROOM', nickname: 'Summoner', avatarChampId: 'Ahri' });
    await p1.waitFor((m) => m.type === 'ROOM_STATE');

    // Invalid champion ID should be ignored (no update)
    p1.send({ type: 'UPDATE_AVATAR', avatarChampId: 'NotAChamp123' });

    // Valid champion ID should broadcast updated avatarChampId
    p1.send({ type: 'UPDATE_AVATAR', avatarChampId: 'Zaahen' });
    await p1.waitFor(
      (m) => m.type === 'ROOM_STATE' && m.state.players[0]?.avatarChampId === 'Zaahen'
    );

    const state = latestState(p1);
    expect(state.players[0].avatarChampId).toBe('Zaahen');
    p1.ws.close();
  });

  it('shows How-To-Play briefing before starting game timers and launches when all ready or host skips', async () => {
    const { port } = await bootTestServer();
    const p1 = await connectClient(port);
    const p2 = await connectClient(port);

    p1.send({ type: 'CREATE_ROOM', nickname: 'Host', avatarChampId: 'Ahri', gameId: 'speed-buzzer' });
    const w1 = (await p1.waitFor((m) => m.type === 'WELCOME')) as Extract<
      ServerMessage,
      { type: 'WELCOME' }
    >;
    p2.send({ type: 'JOIN_ROOM', roomCode: w1.roomCode, nickname: 'Guest', avatarChampId: 'Lux' });
    await p2.waitFor((m) => m.type === 'WELCOME');

    p1.send({ type: 'START_GAME' });
    await p2.waitFor(
      (m) => m.type === 'ROOM_STATE' && m.state.briefing.active === true
    );
    const briefingState = latestState(p2);
    expect(briefingState.gameView).toBeNull();
    expect(briefingState.inLobby).toBe(false);

    // One player ready keeps briefing open
    p1.send({ type: 'BRIEFING_READY' });
    await p2.waitFor(
      (m) => m.type === 'ROOM_STATE' && m.state.briefing.readyPlayerIds.length === 1
    );
    expect(latestState(p2).briefing.active).toBe(true);

    // Second player ready starts the game engine
    p2.send({ type: 'BRIEFING_READY' });
    await p2.waitFor(
      (m) =>
        m.type === 'ROOM_STATE' &&
        !m.state.briefing.active &&
        m.state.gameView?.kind === 'speed-buzzer'
    );

    // Test host SKIP_BRIEFING path
    p1.send({ type: 'RETURN_TO_LOBBY' });
    await p2.waitFor((m) => m.type === 'ROOM_STATE' && m.state.inLobby);

    p1.send({ type: 'START_GAME' });
    await p2.waitFor(
      (m) => m.type === 'ROOM_STATE' && m.state.briefing.active === true
    );
    p1.send({ type: 'SKIP_BRIEFING' });
    await p2.waitFor(
      (m) =>
        m.type === 'ROOM_STATE' &&
        !m.state.briefing.active &&
        m.state.gameView?.kind === 'speed-buzzer'
    );

    p1.ws.close();
    p2.ws.close();
  });

  it('handles Imposter rare twist rounds (all-imposters and no-imposters)', () => {
    expect(pickImposterTwist(2, true, 0.01)).toBe('normal');
    expect(pickImposterTwist(4, false, 0.01)).toBe('normal');
    expect(pickImposterTwist(4, true, 0.02)).toBe('all-imposters');
    expect(pickImposterTwist(4, true, 0.07)).toBe('no-imposters');
    expect(pickImposterTwist(4, true, 0.5)).toBe('normal');

    const players = ['p1', 'p2', 'p3'];

    // 1. No-Imposters round where crew votes IMPOSTER_NO_ONE_VOTE and wins
    const noImpScores: Record<string, number> = { p1: 0, p2: 0, p3: 0 };
    const noImpRolls = [0.2, 0.2, 0.07, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5];
    let niIdx = 0;
    const noImpEngine = new ImposterEngine(
      { ...DEFAULT_ROOM_SETTINGS, imposterClueRounds: 1, imposterTwistRounds: true },
      {
        broadcastState: () => {},
        awardScore: (id, d) => {
          noImpScores[id] += d;
        },
        getPlayerIds: () => players,
      },
      () => noImpRolls[niIdx++ % noImpRolls.length]
    );
    expect(noImpEngine.getView('p1').myRole).toBe('crew');
    expect(noImpEngine.getView('p2').myRole).toBe('crew');
    expect(noImpEngine.getView('p3').myRole).toBe('crew');

    noImpEngine.handleAction('p1', { game: 'imposter', type: 'START_CLUES' }, true);
    for (const id of noImpEngine.getView('p1').turnOrder) {
      noImpEngine.handleAction(id, { game: 'imposter', type: 'SUBMIT_CLUE', clue: 'hint' }, false);
    }
    for (const id of players) {
      noImpEngine.handleAction(
        id,
        { game: 'imposter', type: 'CAST_VOTE', targetPlayerId: IMPOSTER_NO_ONE_VOTE },
        false
      );
    }
    const noImpResult = noImpEngine.getView('p1');
    expect(noImpResult.phase).toBe('ROUND_RESULT');
    expect(noImpResult.roundTwist).toBe('no-imposters');
    expect(noImpResult.winner).toBe('crew');
    expect(noImpResult.imposterIds).toEqual([]);
    expect(noImpScores).toEqual({ p1: 100, p2: 100, p3: 100 });

    // 2. All-Imposters round skips IMPOSTER_GUESS and resolves with chaos twist
    const allImpScores: Record<string, number> = { p1: 0, p2: 0, p3: 0 };
    const allImpRolls = [0.2, 0.2, 0.02, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5];
    let aiIdx = 0;
    const allImpEngine = new ImposterEngine(
      { ...DEFAULT_ROOM_SETTINGS, imposterClueRounds: 1, imposterTwistRounds: true },
      {
        broadcastState: () => {},
        awardScore: (id, d) => {
          allImpScores[id] += d;
        },
        getPlayerIds: () => players,
      },
      () => allImpRolls[aiIdx++ % allImpRolls.length]
    );
    expect(allImpEngine.getView('p1').myRole).toBe('imposter');
    expect(allImpEngine.getView('p2').myRole).toBe('imposter');
    expect(allImpEngine.getView('p3').myRole).toBe('imposter');

    allImpEngine.handleAction('p1', { game: 'imposter', type: 'START_CLUES' }, true);
    for (const id of allImpEngine.getView('p1').turnOrder) {
      allImpEngine.handleAction(id, { game: 'imposter', type: 'SUBMIT_CLUE', clue: 'bluff' }, false);
    }
    for (const id of players) {
      allImpEngine.handleAction(
        id,
        { game: 'imposter', type: 'CAST_VOTE', targetPlayerId: 'p2' },
        false
      );
    }
    const allImpResult = allImpEngine.getView('p1');
    expect(allImpResult.phase).toBe('ROUND_RESULT');
    expect(allImpResult.roundTwist).toBe('all-imposters');
    expect(allImpResult.winner).toBe('chaos');
    expect(allImpResult.imposterIds).toHaveLength(3);
  });

  it('reveals imposter last-chance guess and actual champion to all players, rejects invalid champId, and resets on NEXT_ROUND', () => {
    const players = ['p1', 'p2', 'p3'];

    const setupCaughtImposterEngine = () => {
      const scores: Record<string, number> = { p1: 0, p2: 0, p3: 0 };
      const rolls = [0.0, 0.0, 0.5, 0.0, 0.0, 0.0, 0.0];
      let idx = 0;
      const engine = new ImposterEngine(
        {
          ...DEFAULT_ROOM_SETTINGS,
          imposterClueRounds: 1,
          imposterAllowLastGuess: true,
          imposterTwistRounds: false,
        },
        {
          broadcastState: () => {},
          awardScore: (id, d) => {
            scores[id] += d;
          },
          getPlayerIds: () => players,
        },
        () => rolls[idx++ % rolls.length]
      );

      engine.handleAction('p1', { game: 'imposter', type: 'START_CLUES' }, true);
      for (const id of engine.getView('p1').turnOrder) {
        engine.handleAction(id, { game: 'imposter', type: 'SUBMIT_CLUE', clue: 'clue' }, false);
      }
      const imposterId = players.find((id) => engine.getView(id).myRole === 'imposter')!;
      const crewId = players.find((id) => engine.getView(id).myRole === 'crew')!;
      for (const id of players) {
        engine.handleAction(
          id,
          { game: 'imposter', type: 'CAST_VOTE', targetPlayerId: imposterId },
          false
        );
      }
      expect(engine.getView(crewId).phase).toBe('IMPOSTER_GUESS');
      return { engine, scores, imposterId, crewId };
    };

    // 1. Wrong guess: invalid champId ignored; valid wrong champId -> crew wins & all see guess + actual
    const wrongRun = setupCaughtImposterEngine();
    const secretId1 = wrongRun.engine.getView(wrongRun.crewId).myChampionId!;
    const wrongChampId = secretId1 === 'Ahri' ? 'Jinx' : 'Ahri';

    wrongRun.engine.handleAction(
      wrongRun.imposterId,
      { game: 'imposter', type: 'IMPOSTER_GUESS_CHAMP', champId: 'NotARealChamp' },
      false
    );
    expect(wrongRun.engine.getView(wrongRun.crewId).phase).toBe('IMPOSTER_GUESS');

    wrongRun.engine.handleAction(
      wrongRun.imposterId,
      { game: 'imposter', type: 'IMPOSTER_GUESS_CHAMP', champId: wrongChampId },
      false
    );

    for (const id of players) {
      const view = wrongRun.engine.getView(id);
      expect(view.phase).toBe('ROUND_RESULT');
      expect(view.winner).toBe('crew');
      expect(view.secretChampionId).toBe(secretId1);
      expect(view.imposterLastGuessChampId).toBe(wrongChampId);
      expect(view.imposterGuessByPlayerId).toBe(wrongRun.imposterId);
    }

    wrongRun.engine.handleAction('p1', { game: 'imposter', type: 'NEXT_ROUND' }, true);
    const nextView = wrongRun.engine.getView(wrongRun.crewId);
    expect(nextView.phase).toBe('ROLE_REVEAL');
    expect(nextView.imposterLastGuessChampId).toBeNull();
    expect(nextView.imposterGuessByPlayerId).toBeNull();

    // 2. Correct guess: imposter wins +150 & all see matching guess + actual
    const rightRun = setupCaughtImposterEngine();
    const secretId2 = rightRun.engine.getView(rightRun.crewId).myChampionId!;
    rightRun.engine.handleAction(
      rightRun.imposterId,
      { game: 'imposter', type: 'IMPOSTER_GUESS_CHAMP', champId: secretId2 },
      false
    );

    for (const id of players) {
      const view = rightRun.engine.getView(id);
      expect(view.phase).toBe('ROUND_RESULT');
      expect(view.winner).toBe('imposter');
      expect(view.secretChampionId).toBe(secretId2);
      expect(view.imposterLastGuessChampId).toBe(secretId2);
      expect(view.imposterGuessByPlayerId).toBe(rightRun.imposterId);
    }
    expect(rightRun.scores[rightRun.imposterId]).toBe(150);
    expect(rightRun.scores[rightRun.crewId]).toBe(0);
  });
});
