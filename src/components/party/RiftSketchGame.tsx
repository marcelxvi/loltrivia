import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Clock,
  Eraser,
  PaintBucket,
  PenTool,
  Send,
  Trash2,
  Trophy,
  Undo2,
} from 'lucide-react';
import {
  playCloseGuessSound,
  playCorrectSound,
  playCountdownTickSound,
  playPhaseStartSound,
  playRevealSound,
  playTimeUpSound,
  playVictoryFanfareSound,
} from '../../lib/sound';
import type {
  PartyGameAction,
  PlayerPublic,
  RiftSketchView,
  SketchDrawEvent,
} from '../../shared/partyProtocol';
import { PartyLeaderboard, type LeaderboardPlayerMeta } from './PartyLeaderboard';

const LOGICAL_W = 960;
const LOGICAL_H = 600;

const PALETTE = [
  '#010A13',
  '#FFFFFF',
  '#C89B3C',
  '#0AC8B9',
  '#EF4444',
  '#F97316',
  '#FACC15',
  '#22C55E',
  '#3B82F6',
  '#6366F1',
  '#A855F7',
  '#EC4899',
  '#78350F',
  '#64748B',
];

const BRUSH_SIZES = [4, 9, 16, 26];

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function floodFillCanvas(
  ctx: CanvasRenderingContext2D,
  startX: number,
  startY: number,
  fillHex: string
): void {
  const sx = Math.max(0, Math.min(LOGICAL_W - 1, Math.round(startX)));
  const sy = Math.max(0, Math.min(LOGICAL_H - 1, Math.round(startY)));
  const img = ctx.getImageData(0, 0, LOGICAL_W, LOGICAL_H);
  const data = img.data;
  const idx0 = (sy * LOGICAL_W + sx) * 4;
  const tr = data[idx0];
  const tg = data[idx0 + 1];
  const tb = data[idx0 + 2];
  const [fr, fg, fb] = hexToRgb(fillHex);

  if (Math.abs(tr - fr) <= 6 && Math.abs(tg - fg) <= 6 && Math.abs(tb - fb) <= 6) {
    return;
  }

  const tol = 28;
  const matches = (i: number) =>
    Math.abs(data[i] - tr) <= tol &&
    Math.abs(data[i + 1] - tg) <= tol &&
    Math.abs(data[i + 2] - tb) <= tol;

  const stack: number[] = [sx, sy];
  const visited = new Uint8Array(LOGICAL_W * LOGICAL_H);

  while (stack.length > 0) {
    const y = stack.pop()!;
    const x = stack.pop()!;
    const pIdx = y * LOGICAL_W + x;
    if (visited[pIdx]) continue;
    visited[pIdx] = 1;

    const di = pIdx * 4;
    if (!matches(di)) continue;
    data[di] = fr;
    data[di + 1] = fg;
    data[di + 2] = fb;
    data[di + 3] = 255;

    if (x > 0) stack.push(x - 1, y);
    if (x < LOGICAL_W - 1) stack.push(x + 1, y);
    if (y > 0) stack.push(x, y - 1);
    if (y < LOGICAL_H - 1) stack.push(x, y + 1);
  }

  ctx.putImageData(img, 0, 0);
}

function drawEventOnCtx(ctx: CanvasRenderingContext2D, ev: SketchDrawEvent): void {
  if (ev.type === 'clear') {
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    return;
  }
  if (ev.type === 'fill') {
    floodFillCanvas(ctx, ev.x, ev.y, ev.color);
    return;
  }
  if (ev.type === 'stroke' && ev.points.length > 0) {
    ctx.save();
    ctx.strokeStyle = ev.color;
    ctx.fillStyle = ev.color;
    ctx.lineWidth = ev.size;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (ev.points.length === 1) {
      ctx.beginPath();
      ctx.arc(ev.points[0].x, ev.points[0].y, ev.size / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(ev.points[0].x, ev.points[0].y);
      for (let i = 1; i < ev.points.length; i += 1) {
        ctx.lineTo(ev.points[i].x, ev.points[i].y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
}

interface RiftSketchGameProps {
  view: RiftSketchView;
  players: PlayerPublic[];
  myPlayerId: string;
  isHost: boolean;
  soundEnabled: boolean;
  onAction: (action: PartyGameAction) => void;
  onReturnToLobby: () => void;
  subscribeCanvasEvents: (fn: (ev: SketchDrawEvent) => void) => () => void;
}

export function RiftSketchGame({
  view,
  players,
  myPlayerId,
  isHost,
  soundEnabled,
  onAction,
  onReturnToLobby,
  subscribeCanvasEvents,
}: RiftSketchGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const localLogRef = useRef<SketchDrawEvent[]>([]);
  const activePointsRef = useRef<Array<{ x: number; y: number }>>([]);
  const drawingRef = useRef(false);

  const prevPhaseRef = useRef(view.phase);
  const prevSecondsRef = useRef(view.secondsLeft);
  const prevSolvedCountRef = useRef(view.solvedPlayerIds.length);
  const prevLastChatIdRef = useRef(view.chat[view.chat.length - 1]?.id ?? null);

  const [tool, setTool] = useState<'pen' | 'fill' | 'eraser'>('pen');
  const [color, setColor] = useState('#010A13');
  const [brushSize, setBrushSize] = useState(9);
  const [chatInput, setChatInput] = useState('');

  const isDrawer = view.drawerId === myPlayerId;
  const drawerName =
    players.find((p) => p.id === view.drawerId)?.nickname ?? 'Drawer';

  // Audio cues for countdowns, solves, close guesses, time-up, and podium
  useEffect(() => {
    const prevPhase = prevPhaseRef.current;
    const prevSeconds = prevSecondsRef.current;
    const prevSolvedCount = prevSolvedCountRef.current;
    const lastChat = view.chat[view.chat.length - 1];
    const prevChatId = prevLastChatIdRef.current;

    prevPhaseRef.current = view.phase;
    prevSecondsRef.current = view.secondsLeft;
    prevSolvedCountRef.current = view.solvedPlayerIds.length;
    prevLastChatIdRef.current = lastChat?.id ?? null;

    if (view.solvedPlayerIds.length > prevSolvedCount) {
      playCorrectSound(view.solvedPlayerIds.length, soundEnabled);
    }

    if (lastChat && lastChat.id !== prevChatId && lastChat.tone === 'close') {
      playCloseGuessSound(soundEnabled);
    }

    if (prevPhase !== view.phase) {
      if (view.phase === 'DRAWING') {
        playPhaseStartSound(soundEnabled);
      } else if (view.phase === 'ROUND_REVEAL') {
        const guesserCount = Math.max(1, players.length - 1);
        if (view.solvedPlayerIds.length >= guesserCount) {
          playRevealSound('high', soundEnabled);
        } else {
          playTimeUpSound(soundEnabled);
        }
      } else if (view.phase === 'FINAL_PODIUM') {
        playVictoryFanfareSound(soundEnabled);
      }
      return;
    }

    if (view.secondsLeft !== prevSeconds) {
      if (
        view.phase === 'DRAWING' &&
        view.secondsLeft <= 5 &&
        view.secondsLeft >= 1
      ) {
        playCountdownTickSound(view.secondsLeft, soundEnabled);
      } else if (
        view.phase === 'WORD_PICK' &&
        isDrawer &&
        view.secondsLeft <= 3 &&
        view.secondsLeft >= 1
      ) {
        playCountdownTickSound(view.secondsLeft, soundEnabled);
      }
    }
  }, [
    view.phase,
    view.secondsLeft,
    view.solvedPlayerIds.length,
    view.chat,
    players.length,
    isDrawer,
    soundEnabled,
  ]);

  const leaderboardMeta = useMemo(() => {
    const meta: Record<string, LeaderboardPlayerMeta> = {};
    for (const p of players) {
      const drawing = p.id === view.drawerId;
      const solved = view.solvedPlayerIds.includes(p.id);
      if (drawing) {
        meta[p.id] = {
          badge: 'Drawing',
          badgeTone: 'purple',
        };
      } else if (solved) {
        meta[p.id] = {
          badge: 'Solved',
          badgeTone: 'emerald',
          checkmark: true,
          highlighted: true,
        };
      }
    }
    return meta;
  }, [players, view.drawerId, view.solvedPlayerIds]);

  const replayAll = useCallback((events: SketchDrawEvent[]) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    for (const ev of events) {
      drawEventOnCtx(ctx, ev);
    }
  }, []);

  // Sync on turn changes or initial mount/reconnect
  useEffect(() => {
    localLogRef.current = [...view.strokeLog];
    replayAll(localLogRef.current);
  }, [view.roundNumber, view.turnIndex, view.phase, view.strokeLog.length === 0, replayAll]);

  // Listen for live canvas events
  useEffect(() => {
    return subscribeCanvasEvents((ev) => {
      if (ev.type === 'clear') {
        localLogRef.current = [];
        replayAll([]);
        return;
      }
      if (ev.type === 'undo') {
        localLogRef.current.pop();
        replayAll(localLogRef.current);
        return;
      }
      localLogRef.current.push(ev);
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d', { willReadFrequently: true });
      if (ctx) drawEventOnCtx(ctx, ev);
    });
  }, [replayAll, subscribeCanvasEvents]);

  const toLogical = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.round(((clientX - rect.left) / rect.width) * LOGICAL_W),
      y: Math.round(((clientY - rect.top) / rect.height) * LOGICAL_H),
    };
  };

  const emitDrawEvent = (ev: SketchDrawEvent) => {
    if (ev.type === 'clear') {
      localLogRef.current = [];
      replayAll([]);
    } else if (ev.type === 'undo') {
      localLogRef.current.pop();
      replayAll(localLogRef.current);
    } else {
      localLogRef.current.push(ev);
      const ctx = canvasRef.current?.getContext('2d', { willReadFrequently: true });
      if (ctx) drawEventOnCtx(ctx, ev);
    }
    onAction({ game: 'rift-sketch', type: 'DRAW_EVENT', event: ev });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawer || view.phase !== 'DRAWING') return;
    const pt = toLogical(e.clientX, e.clientY);
    if (tool === 'fill') {
      emitDrawEvent({ type: 'fill', x: pt.x, y: pt.y, color });
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    activePointsRef.current = [pt];
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !isDrawer || view.phase !== 'DRAWING') return;
    const pt = toLogical(e.clientX, e.clientY);
    const pts = activePointsRef.current;
    const last = pts[pts.length - 1];
    if (last && Math.hypot(pt.x - last.x, pt.y - last.y) < 3) return;
    pts.push(pt);

    const ctx = canvasRef.current?.getContext('2d', { willReadFrequently: true });
    if (ctx && last) {
      drawEventOnCtx(ctx, {
        type: 'stroke',
        color: tool === 'eraser' ? '#F8FAFC' : color,
        size: brushSize,
        points: [last, pt],
      });
    }
  };

  const handlePointerUp = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const pts = activePointsRef.current;
    activePointsRef.current = [];
    if (pts.length === 0) return;

    const strokeEv: SketchDrawEvent = {
      type: 'stroke',
      color: tool === 'eraser' ? '#F8FAFC' : color,
      size: brushSize,
      points: pts,
    };
    localLogRef.current.push(strokeEv);
    onAction({ game: 'rift-sketch', type: 'DRAW_EVENT', event: strokeEv });
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = chatInput.trim();
    if (!cleaned) return;
    onAction({ game: 'rift-sketch', type: 'SUBMIT_CHAT', text: cleaned });
    setChatInput('');
  };

  if (view.phase === 'FINAL_PODIUM') {
    const sorted = [...players].sort((a, b) => b.score - a.score);
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-[#C89B3C]/45 bg-[#091428]/95 p-6 text-center">
        <Trophy className="mx-auto h-9 w-9 text-[#C89B3C]" />
        <h2 className="mt-2 font-[var(--font-display)] text-2xl font-extrabold text-[#F0E6D2]">
          Rift Sketch Standings
        </h2>
        <div className="mt-4 space-y-2">
          {sorted.map((p, idx) => (
            <div
              key={p.id}
              className="flex items-center justify-between rounded-xl border border-white/10 bg-[#010A13]/80 px-4 py-2.5 text-sm"
            >
              <span className="font-bold text-[#F0E6D2]">
                #{idx + 1} {p.nickname}
              </span>
              <span className="font-[var(--font-mono)] font-bold text-[#A855F7]">
                {p.score} pts
              </span>
            </div>
          ))}
        </div>
        {isHost && (
          <button
            type="button"
            onClick={onReturnToLobby}
            className="mt-5 rounded-xl bg-gradient-to-r from-[#C89B3C] to-[#A67C2E] px-6 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[#010A13]"
          >
            Back to Lobby
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Header + Canvas */}
      <div className="space-y-3 lg:col-span-8">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#C89B3C]/35 bg-[#091428]/90 px-4 py-3">
          <div className="text-xs text-[#A09B8C]">
            Round {view.roundNumber}/{view.totalRounds} · Turn {view.turnIndex}/
            {view.totalTurnsInRound} ·{' '}
            <strong className="text-[#F0E6D2]">{drawerName}</strong> drawing
          </div>
          <div className="font-[var(--font-mono)] text-base font-extrabold tracking-[0.18em] text-[#C89B3C]">
            {view.secretWord ? view.secretWord : view.maskedWord}
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#0AC8B9]/40 bg-[#0AC8B9]/10 px-3 py-1 font-[var(--font-mono)] text-xs font-bold text-[#0AC8B9]">
            <Clock className="h-3.5 w-3.5" /> {view.secondsLeft}s
          </div>
        </div>

        {/* Canvas Box */}
        <div className="relative overflow-hidden rounded-2xl border-2 border-[#C89B3C]/40 bg-[#F8FAFC]">
          <canvas
            ref={canvasRef}
            width={LOGICAL_W}
            height={LOGICAL_H}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className={`block aspect-[16/10] w-full touch-none ${
              isDrawer && view.phase === 'DRAWING' ? 'cursor-crosshair' : 'cursor-default'
            }`}
          />

          {view.phase === 'WORD_PICK' && (
            <div className="absolute inset-0 flex items-center justify-center bg-[#010A13]/85 p-4 backdrop-blur-sm">
              {isDrawer && view.wordChoices ? (
                <div className="max-w-md text-center">
                  <p className="text-xs font-bold uppercase tracking-widest text-[#C89B3C]">
                    Pick a League prompt to draw ({view.secondsLeft}s)
                  </p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                    {view.wordChoices.map((w) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() =>
                          onAction({
                            game: 'rift-sketch',
                            type: 'PICK_WORD',
                            word: w,
                          })
                        }
                        className="rounded-xl border border-[#C89B3C]/60 bg-[#091428] px-4 py-2.5 text-sm font-bold text-[#F0E6D2] transition hover:bg-[#C89B3C] hover:text-[#010A13]"
                      >
                        {w}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="font-[var(--font-display)] text-xl font-bold text-[#F0E6D2]">
                  {drawerName} is choosing a word...
                </p>
              )}
            </div>
          )}

          {view.phase === 'ROUND_REVEAL' && view.lastRevealWord && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#010A13]/80 p-4 text-center backdrop-blur-xs">
              <p className="text-xs font-bold uppercase tracking-widest text-[#0AC8B9]">
                Answer Was
              </p>
              <p className="mt-1 font-[var(--font-display)] text-3xl font-extrabold text-[#F0E6D2]">
                {view.lastRevealWord}
              </p>
            </div>
          )}
        </div>

        {/* Drawing Toolbar (Drawer Only) */}
        {isDrawer && view.phase === 'DRAWING' && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#091428]/90 p-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {PALETTE.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    setColor(c);
                    if (tool === 'eraser') setTool('pen');
                  }}
                  aria-label={`Color ${c}`}
                  className={`h-6 w-6 rounded-full border-2 transition ${
                    color === c && tool !== 'eraser'
                      ? 'scale-115 border-[#0AC8B9]'
                      : 'border-white/25'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {BRUSH_SIZES.map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setBrushSize(sz)}
                  className={`rounded-lg border px-2 py-1 text-[11px] font-bold ${
                    brushSize === sz
                      ? 'border-[#0AC8B9] bg-[#0AC8B9]/20 text-[#0AC8B9]'
                      : 'border-white/15 bg-white/5 text-[#C8C3B8]'
                  }`}
                >
                  {sz}px
                </button>
              ))}

              <button
                type="button"
                onClick={() => setTool('pen')}
                className={`rounded-lg border p-2 ${
                  tool === 'pen'
                    ? 'border-[#C89B3C] bg-[#C89B3C]/20 text-[#C89B3C]'
                    : 'border-white/15 text-[#A09B8C]'
                }`}
                title="Brush"
              >
                <PenTool className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setTool('fill')}
                className={`rounded-lg border p-2 ${
                  tool === 'fill'
                    ? 'border-[#C89B3C] bg-[#C89B3C]/20 text-[#C89B3C]'
                    : 'border-white/15 text-[#A09B8C]'
                }`}
                title="Fill Bucket"
              >
                <PaintBucket className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setTool('eraser')}
                className={`rounded-lg border p-2 ${
                  tool === 'eraser'
                    ? 'border-[#C89B3C] bg-[#C89B3C]/20 text-[#C89B3C]'
                    : 'border-white/15 text-[#A09B8C]'
                }`}
                title="Eraser"
              >
                <Eraser className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => emitDrawEvent({ type: 'undo' })}
                className="rounded-lg border border-white/15 p-2 text-[#A09B8C] hover:text-white"
                title="Undo"
              >
                <Undo2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => emitDrawEvent({ type: 'clear' })}
                className="rounded-lg border border-red-500/35 p-2 text-red-300 hover:bg-red-500/20"
                title="Clear Canvas"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Right Column: Live Leaderboard + Guess Chat */}
      <div className="flex flex-col gap-3 lg:col-span-4 lg:h-[580px]">
        <PartyLeaderboard
          compact
          players={players}
          myPlayerId={myPlayerId}
          playerMeta={leaderboardMeta}
        />

        <div className="flex min-h-[280px] flex-1 flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#091428]/85 p-3">
          <div className="flex-1 space-y-1.5 overflow-y-auto pr-1 text-xs">
            {view.chat.map((entry) => (
              <div
                key={entry.id}
                className={`rounded-lg px-2.5 py-1.5 ${
                  entry.tone === 'correct'
                    ? 'bg-emerald-500/20 font-bold text-emerald-200'
                    : entry.tone === 'close'
                      ? 'bg-amber-500/20 font-bold text-amber-200'
                      : entry.tone === 'system'
                        ? 'bg-white/5 text-[#0AC8B9]'
                        : 'bg-[#010A13]/60 text-[#F0E6D2]'
                }`}
              >
                {entry.senderId ? (
                  <>
                    <strong className="text-[#C89B3C]">{entry.senderName}:</strong>{' '}
                    {entry.text}
                  </>
                ) : (
                  entry.text
                )}
              </div>
            ))}
          </div>

          <form onSubmit={handleChatSubmit} className="mt-2.5 flex gap-2">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder={
                isDrawer ? 'Chat disabled while drawing...' : 'Type your guess...'
              }
              disabled={isDrawer && view.phase === 'DRAWING'}
              className="flex-1 rounded-xl border border-[#C89B3C]/35 bg-[#010A13] px-3 py-2 text-xs text-[#F0E6D2] focus:border-[#0AC8B9] focus:outline-none disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={isDrawer && view.phase === 'DRAWING'}
              className="rounded-xl bg-[#C89B3C] px-3.5 py-2 text-[#010A13] disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
