import { useRef, useState } from 'react';
import {
  Check,
  Eye,
  EyeOff,
  FastForward,
  HelpCircle,
  Palette,
  Play,
  Radio,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { getChampionIconUrl } from '../../lib/ddragon';
import { PARTY_GAMES } from '../../lib/hubCatalog';
import type { PlayerPublic } from '../../shared/partyProtocol';
import type { PartyGameId } from '../../types/game';
import { SplashImage } from '../SplashImage';

interface PartyHowToPlayProps {
  gameId: PartyGameId;
  mode: 'online-briefing' | 'local-intro' | 'modal';
  players?: PlayerPublic[];
  myPlayerId?: string;
  readyPlayerIds?: string[];
  isHost?: boolean;
  onToggleReady?: () => void;
  onSkip?: () => void;
  onContinueLocal?: () => void;
  onCloseModal?: () => void;
}

const GAME_STEPS: Record<PartyGameId, Array<{ title: string; body: string }>> = {
  imposter: [
    {
      title: '1. Peek Your Secret Role',
      body: 'Everyone receives the same League champion except 1–2 Imposters (Blind or Decoy). Keep your screen private!',
    },
    {
      title: '2. Drop 1-Word Clues',
      body: 'Take turns giving a single clue word. Too obvious and the Imposter catches on; too vague and friends suspect you!',
    },
    {
      title: '3. Vote & Last-Chance Guess',
      body: 'Vote out who feels off. If caught, the Imposter gets one final shot to guess the champion and steal the win!',
    },
  ],
  wavelength: [
    {
      title: '1. Psychic Sees the Target',
      body: 'Only the Psychic sees where the gold bullseye sits between two League extremes.',
    },
    {
      title: '2. Name One Champion',
      body: 'The Psychic picks a single champion clue whose vibe/kit belongs in that exact spot on the dial.',
    },
    {
      title: '3. Debate & Place the Needle',
      body: 'Everyone drags the needle to match the Psychic’s brainwave. Bullseye = 4 pts, Teal = 3 pts, Blue = 2 pts!',
    },
  ],
  'speed-buzzer': [
    {
      title: '1. Clues Unlock Every Few Seconds',
      body: 'Each round starts hard (Region + Release Year) and adds Role, Ability Icon, Zoomed Splash, and Full Splash.',
    },
    {
      title: '2. Race for Max Points',
      body: 'Buzzing in on Stage 1 earns 500 pts (+50 First Blood!), dropping down to 100 pts on Stage 5.',
    },
    {
      title: '3. Mind the Cooldown',
      body: 'Guessing the wrong champion locks you out for 2 seconds while friends keep racing!',
    },
  ],
  'rift-sketch': [
    {
      title: '1. Pick a League Word',
      body: 'The active artist chooses from 3 Champions, Items, or Abilities.',
    },
    {
      title: '2. Sketch Live on Canvas',
      body: 'Draw clues without letters/words while timed letter hints unlock for guessers.',
    },
    {
      title: '3. Type Fast & Watch for "Close!"',
      body: 'Typo within 2 letters? Only you see a "Close!" toast. Exact answers award points and hide from chat!',
    },
  ],
};

// ---------------- Interactive Demo 1: Champion Imposter ----------------
function ImposterDemo() {
  const [roleTab, setRoleTab] = useState<'crew' | 'blind' | 'decoy'>('crew');
  const [cardHidden, setCardHidden] = useState(false);
  const [selectedClueIdx, setSelectedClueIdx] = useState<number>(2);

  const sampleClues = [
    { name: 'Player 1', word: 'Four', verdict: 'Specific & true for Jhin — looks safe.' },
    { name: 'Player 2', word: 'Mask', verdict: 'Fits Jhin cleanly without giving it away.' },
    {
      name: 'Player 3 (Imposter?)',
      word: 'Guns?',
      verdict: 'Suspiciously generic — they probably do not know it is Jhin!',
    },
  ];

  return (
    <div className="space-y-4 rounded-xl border border-[#EF4444]/30 bg-[#010A13]/85 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[#EF4444]">
          Try Interactive Example
        </span>
        <div className="inline-flex rounded-full border border-white/10 bg-[#091428] p-0.5 text-[11px]">
          {(
            [
              ['crew', 'Crew Card'],
              ['blind', 'Blind Imposter'],
              ['decoy', 'Decoy Imposter'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setRoleTab(id);
                setCardHidden(false);
              }}
              className={`rounded-full px-2.5 py-1 font-bold transition ${
                roleTab === id
                  ? 'bg-[#EF4444] text-white'
                  : 'text-[#A09B8C] hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-white/10 bg-[#091428]/90 p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase text-[#A09B8C]">
              Preview Card
            </span>
            <button
              type="button"
              onClick={() => setCardHidden((h) => !h)}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0AC8B9]"
            >
              {cardHidden ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
              {cardHidden ? 'Reveal' : 'Hide'}
            </button>
          </div>
          {cardHidden ? (
            <div className="py-5 text-center text-xs text-[#7E7A6E]">
              Hidden for screen-share safety
            </div>
          ) : roleTab === 'blind' ? (
            <div className="flex items-center gap-3 py-2">
              <ShieldAlert className="h-9 w-9 shrink-0 text-red-400" />
              <div>
                <p className="text-xs font-extrabold text-red-300">YOU ARE THE IMPOSTER</p>
                <p className="text-[11px] text-[#A09B8C]">Fake a clue based on others!</p>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3 py-1">
              <img
                src={getChampionIconUrl(roleTab === 'crew' ? 'Jhin' : 'Aphelios')}
                alt="Sample Champion"
                className="h-11 w-11 rounded-lg border border-[#C89B3C]/60 object-cover"
              />
              <div>
                <p className="text-xs font-bold text-[#F0E6D2]">
                  {roleTab === 'crew' ? 'Jhin (Secret Champ)' : 'Aphelios (Decoy!)'}
                </p>
                <p className="text-[11px] text-[#A09B8C]">
                  {roleTab === 'crew'
                    ? 'Bot · Ionia'
                    : 'Imposter thinks it is Aphelios!'}
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="space-y-1.5 rounded-xl border border-white/10 bg-[#091428]/90 p-3">
          <p className="text-[10px] font-bold uppercase text-[#A09B8C]">
            Tap a Sample Clue
          </p>
          <div className="flex flex-wrap gap-1.5">
            {sampleClues.map((c, idx) => (
              <button
                key={c.word}
                type="button"
                onClick={() => setSelectedClueIdx(idx)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition ${
                  selectedClueIdx === idx
                    ? 'border-[#C89B3C] bg-[#C89B3C]/20 text-[#F0E6D2]'
                    : 'border-white/10 bg-[#010A13] text-[#A09B8C]'
                }`}
              >
                “{c.word}”
              </button>
            ))}
          </div>
          <p className="pt-1 text-[11px] text-[#C8C3B8]">
            {sampleClues[selectedClueIdx].verdict}
          </p>
        </div>
      </div>
    </div>
  );
}

// ---------------- Interactive Demo 2: Hextech Wavelength ----------------
function WavelengthDemo() {
  const [needle, setNeedle] = useState(64);
  const [revealed, setRevealed] = useState(false);
  const target = 82;
  const svgRef = useRef<SVGSVGElement | null>(null);

  const valToRad = (val: number) => Math.PI - (val / 100) * Math.PI;
  const polar = (val: number, r: number) => {
    const a = valToRad(val);
    return { x: 160 + r * Math.cos(a), y: 155 - r * Math.sin(a) };
  };
  const wedgePath = (center: number, hw: number) => {
    const p1 = polar(Math.max(0, center - hw), 130);
    const p2 = polar(Math.min(100, center + hw), 130);
    return `M 160 155 L ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} A 130 130 0 0 1 ${p2.x.toFixed(
      1
    )} ${p2.y.toFixed(1)} Z`;
  };

  const handlePointer = (clientX: number, clientY: number) => {
    if (!svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height * (155 / 170);
    const dx = clientX - cx;
    const dy = Math.max(0, cy - clientY);
    const angle = Math.atan2(dy, dx);
    const val = Math.round(((Math.PI - angle) / Math.PI) * 100);
    setNeedle(Math.max(0, Math.min(100, val)));
  };

  const diff = Math.abs(needle - target);
  const pts = diff <= 4 ? 4 : diff <= 10 ? 3 : diff <= 16 ? 2 : 0;
  const tip = polar(needle, 125);

  return (
    <div className="space-y-3 rounded-xl border border-[#0AC8B9]/35 bg-[#010A13]/85 p-4 text-center">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span className="font-bold uppercase tracking-wider text-[#0AC8B9]">
          Drag the Needle — Clue: Azir
        </span>
        <button
          type="button"
          onClick={() => setRevealed((r) => !r)}
          className="rounded-full border border-[#C89B3C]/50 bg-[#C89B3C]/15 px-3 py-0.5 font-bold text-[#C89B3C]"
        >
          {revealed ? `Score: ${pts} pts (Hide Target)` : 'Test Reveal Target'}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2 text-[11px] font-bold">
        <div className="rounded-lg bg-rose-500/10 py-1 text-rose-200">← Braindead Easy</div>
        <div className="rounded-lg bg-cyan-500/10 py-1 text-cyan-200">
          Mechanical Nightmare →
        </div>
      </div>

      <svg
        ref={svgRef}
        viewBox="0 0 320 170"
        className="mx-auto w-full max-w-[290px] cursor-pointer touch-none select-none"
        onPointerDown={(e) => {
          (e.currentTarget as Element).setPointerCapture(e.pointerId);
          handlePointer(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (e.buttons === 0) return;
          handlePointer(e.clientX, e.clientY);
        }}
      >
        <path
          d="M 30 155 A 130 130 0 0 1 290 155 Z"
          fill="#091428"
          stroke="#C89B3C"
          strokeWidth="2.5"
        />
        {revealed && (
          <g>
            <path d={wedgePath(target, 16)} fill="#3B82F6" opacity="0.45" />
            <path d={wedgePath(target, 10)} fill="#0AC8B9" opacity="0.65" />
            <path d={wedgePath(target, 4)} fill="#F59E0B" opacity="0.9" />
          </g>
        )}
        <line
          x1="160"
          y1="155"
          x2={tip.x}
          y2={tip.y}
          stroke="#F0E6D2"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <circle cx="160" cy="155" r="10" fill="#C89B3C" stroke="#010A13" strokeWidth="2.5" />
      </svg>
    </div>
  );
}

// ---------------- Interactive Demo 3: Speed Buzzer ----------------
function SpeedBuzzerDemo() {
  const [stage, setStage] = useState(1);
  const stages = [
    { stage: 1, pts: 500, label: 'Origin + Year', clue: 'Zaun · 2013' },
    { stage: 2, pts: 400, label: 'Kit Profile', clue: 'Bot · Mana · Ranged' },
    { stage: 3, pts: 300, label: 'Ability Icon', clue: 'Switcheroo! (Q)' },
    { stage: 4, pts: 200, label: 'Zoomed Splash', clue: '3.2× Crop' },
    { stage: 5, pts: 100, label: 'Full Splash', clue: 'Jinx Revealed!' },
  ];
  const current = stages[stage - 1];

  return (
    <div className="space-y-3 rounded-xl border border-[#C89B3C]/35 bg-[#010A13]/85 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span className="font-bold uppercase tracking-wider text-[#C89B3C]">
          Click Stages 1–5 to Preview Clue Unlocks
        </span>
        <span className="font-[var(--font-mono)] font-bold text-[#0AC8B9]">
          Worth {current.pts} pts (+50 First!)
        </span>
      </div>

      <div className="grid grid-cols-5 gap-1.5">
        {stages.map((s) => (
          <button
            key={s.stage}
            type="button"
            onClick={() => setStage(s.stage)}
            className={`rounded-lg border py-1.5 text-[11px] font-bold transition ${
              stage === s.stage
                ? 'border-[#C89B3C] bg-[#C89B3C] text-[#010A13]'
                : 'border-white/10 bg-[#091428] text-[#A09B8C] hover:text-white'
            }`}
          >
            S{s.stage} ({s.pts})
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#091428]/90 p-3">
        <div>
          <p className="text-[10px] font-bold uppercase text-[#A09B8C]">
            Stage {current.stage}: {current.label}
          </p>
          <p className="text-sm font-bold text-[#F0E6D2]">{current.clue}</p>
        </div>
        {stage >= 4 && (
          <div className="h-14 w-24 shrink-0 overflow-hidden rounded-lg border border-[#C89B3C]/50">
            <div
              className="h-full w-full transition-transform duration-500"
              style={{
                transformOrigin: '48% 35%',
                transform: stage === 4 ? 'scale(3.0)' : 'scale(1)',
              }}
            >
              <SplashImage
                champId="Jinx"
                alt="Jinx Demo"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------- Interactive Demo 4: Rift Sketch ----------------
function RiftSketchDemo() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);
  const [color, setColor] = useState('#C89B3C');
  const [guessSample, setGuessSample] = useState<'close' | 'exact'>('close');

  const getPt = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = canvasRef.current!;
    const rect = c.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * c.width,
      y: ((e.clientY - rect.top) / rect.height) * c.height,
    };
  };

  const clearPad = () => {
    const c = canvasRef.current;
    const ctx = c?.getContext('2d');
    if (c && ctx) ctx.clearRect(0, 0, c.width, c.height);
  };

  return (
    <div className="space-y-3 rounded-xl border border-[#A855F7]/35 bg-[#010A13]/85 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span className="font-bold uppercase tracking-wider text-[#D8B4FE]">
          Try Sketching on the Mini Pad
        </span>
        <div className="flex items-center gap-1.5">
          {['#C89B3C', '#0AC8B9', '#EF4444', '#010A13'].map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setColor(c)}
              aria-label={`Demo color ${c}`}
              className={`h-4 w-4 rounded-full border ${
                color === c ? 'scale-125 border-white' : 'border-white/30'
              }`}
              style={{ backgroundColor: c }}
            />
          ))}
          <button
            type="button"
            onClick={clearPad}
            className="ml-1 inline-flex items-center gap-1 rounded border border-white/15 px-2 py-0.5 text-[10px] text-[#C8C3B8]"
          >
            <Trash2 className="h-3 w-3" /> Clear
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <canvas
          ref={canvasRef}
          width={320}
          height={150}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            drawingRef.current = true;
            lastPtRef.current = getPt(e);
          }}
          onPointerMove={(e) => {
            if (!drawingRef.current || !lastPtRef.current) return;
            const pt = getPt(e);
            const ctx = canvasRef.current?.getContext('2d');
            if (ctx) {
              ctx.strokeStyle = color;
              ctx.lineWidth = 4;
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(lastPtRef.current.x, lastPtRef.current.y);
              ctx.lineTo(pt.x, pt.y);
              ctx.stroke();
            }
            lastPtRef.current = pt;
          }}
          onPointerUp={() => {
            drawingRef.current = false;
            lastPtRef.current = null;
          }}
          className="h-[130px] w-full cursor-crosshair touch-none rounded-xl border border-white/15 bg-[#F8FAFC]"
        />

        <div className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#091428]/90 p-3 text-xs">
          <div>
            <p className="text-[10px] font-bold uppercase text-[#A09B8C]">
              Word Hint Preview
            </p>
            <p className="mt-1 font-[var(--font-mono)] text-base font-extrabold tracking-[0.2em] text-[#C89B3C]">
              J _ _ x
            </p>
          </div>
          <div className="space-y-1.5">
            <div className="flex gap-1.5 text-[10px]">
              <button
                type="button"
                onClick={() => setGuessSample('close')}
                className={`rounded px-2 py-0.5 font-bold ${
                  guessSample === 'close'
                    ? 'bg-amber-500/25 text-amber-200'
                    : 'bg-white/5 text-[#A09B8C]'
                }`}
              >
                Type &ldquo;Jinxx&rdquo;
              </button>
              <button
                type="button"
                onClick={() => setGuessSample('exact')}
                className={`rounded px-2 py-0.5 font-bold ${
                  guessSample === 'exact'
                    ? 'bg-emerald-500/25 text-emerald-200'
                    : 'bg-white/5 text-[#A09B8C]'
                }`}
              >
                Type &ldquo;Jinx&rdquo;
              </button>
            </div>
            <p
              className={`rounded px-2 py-1 text-[11px] font-semibold ${
                guessSample === 'close'
                  ? 'bg-amber-500/15 text-amber-200'
                  : 'bg-emerald-500/15 text-emerald-200'
              }`}
            >
              {guessSample === 'close'
                ? 'Private Hint: "Jinxx" is close!'
                : 'Solved! +420 pts (answer hidden from chat)'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

const GAME_ICON: Record<PartyGameId, typeof Sparkles> = {
  imposter: ShieldAlert,
  wavelength: Radio,
  'speed-buzzer': Zap,
  'rift-sketch': Palette,
};

export function PartyHowToPlay({
  gameId,
  mode,
  players = [],
  myPlayerId,
  readyPlayerIds = [],
  isHost = false,
  onToggleReady,
  onSkip,
  onContinueLocal,
  onCloseModal,
}: PartyHowToPlayProps) {
  const meta = PARTY_GAMES.find((g) => g.id === gameId) ?? PARTY_GAMES[0];
  const Icon = GAME_ICON[gameId];
  const steps = GAME_STEPS[gameId];

  const connectedPlayers = players.filter((p) => p.connected);
  const myReady = myPlayerId ? readyPlayerIds.includes(myPlayerId) : false;

  const content = (
    <div className="mx-auto w-full max-w-3xl rounded-2xl border border-[#C89B3C]/45 bg-gradient-to-b from-[#0D1B32] via-[#091428] to-[#050C18] p-5 shadow-[0_24px_80px_rgba(0,0,0,0.85)] sm:p-6">
      <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-4">
        <div className="flex items-center gap-3">
          <div
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-[#010A13]"
            style={{ color: meta.accentFrom }}
          >
            <Icon className="h-5 w-5" />
          </div>
          <div>
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#C89B3C]">
              <HelpCircle className="h-3.5 w-3.5" /> How It&apos;s Played
            </p>
            <h2 className="font-[var(--font-display)] text-2xl font-extrabold text-[#F0E6D2]">
              {meta.name}
            </h2>
          </div>
        </div>

        {mode === 'modal' && onCloseModal && (
          <button
            type="button"
            onClick={onCloseModal}
            aria-label="Close rules"
            className="rounded-full border border-white/15 bg-white/5 p-2 text-[#C8C3B8] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* 3 Quick Steps */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {steps.map((s) => (
          <div
            key={s.title}
            className="rounded-xl border border-white/10 bg-[#010A13]/70 p-3.5"
          >
            <p className="text-xs font-bold text-[#0AC8B9]">{s.title}</p>
            <p className="mt-1 text-xs leading-relaxed text-[#C8C3B8]">{s.body}</p>
          </div>
        ))}
      </div>

      {/* Interactive Demo Widget */}
      <div className="mt-4">
        {gameId === 'imposter' && <ImposterDemo />}
        {gameId === 'wavelength' && <WavelengthDemo />}
        {gameId === 'speed-buzzer' && <SpeedBuzzerDemo />}
        {gameId === 'rift-sketch' && <RiftSketchDemo />}
      </div>

      {/* Footer / Ready Gate Controls */}
      {mode === 'online-briefing' && (
        <div className="mt-5 flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-4 sm:flex-row">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[#A09B8C]">
              Ready ({readyPlayerIds.length}/{connectedPlayers.length}):
            </span>
            {connectedPlayers.map((p) => {
              const ready = readyPlayerIds.includes(p.id);
              return (
                <span
                  key={p.id}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                    ready
                      ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                      : 'border-white/10 bg-white/5 text-[#A09B8C]'
                  }`}
                >
                  {p.nickname}
                  {ready && <Check className="h-3 w-3" />}
                </span>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onToggleReady}
              className={`inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider transition ${
                myReady
                  ? 'border border-emerald-400 bg-emerald-500/20 text-emerald-200'
                  : 'bg-gradient-to-r from-[#0AC8B9] to-[#0891B2] text-[#010A13]'
              }`}
            >
              <Check className="h-4 w-4" />
              {myReady ? 'Ready ✓ (Waiting...)' : "Got It — I'm Ready!"}
            </button>
            {isHost && onSkip && (
              <button
                type="button"
                onClick={onSkip}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#C89B3C]/50 bg-[#C89B3C]/15 px-4 py-2.5 text-xs font-bold text-[#C89B3C] hover:bg-[#C89B3C]/25"
              >
                <FastForward className="h-3.5 w-3.5" /> Start Now
              </button>
            )}
          </div>
        </div>
      )}

      {mode === 'local-intro' && onContinueLocal && (
        <div className="mt-5 flex justify-end border-t border-white/10 pt-4">
          <button
            type="button"
            onClick={onContinueLocal}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#C89B3C] to-[#A67C2E] px-6 py-2.5 text-sm font-extrabold uppercase tracking-wider text-[#010A13]"
          >
            <Play className="h-4 w-4" /> Got It — Let&apos;s Play!
          </button>
        </div>
      )}

      {mode === 'modal' && onCloseModal && (
        <div className="mt-5 flex justify-end border-t border-white/10 pt-4">
          <button
            type="button"
            onClick={onCloseModal}
            className="rounded-xl bg-gradient-to-r from-[#C89B3C] to-[#A67C2E] px-6 py-2 text-xs font-extrabold uppercase tracking-wider text-[#010A13]"
          >
            Back to Game
          </button>
        </div>
      )}
    </div>
  );

  if (mode === 'modal') {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#010A13]/85 p-4 backdrop-blur-md">
        {content}
      </div>
    );
  }

  return content;
}
