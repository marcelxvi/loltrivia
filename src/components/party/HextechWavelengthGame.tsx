import { useRef, useState } from 'react';
import { Check, Eye, EyeOff, HelpCircle, Lock, RotateCcw, Sparkles } from 'lucide-react';
import { WAVELENGTH_PROMPTS } from '../../data/wavelengthPrompts';
import { getChampionById } from '../../lib/datasets';
import { getChampionIconUrl } from '../../lib/ddragon';
import type {
  PartyGameAction,
  PlayerPublic,
  WavelengthView,
} from '../../shared/partyProtocol';
import type { ChampionRecord } from '../../types/game';
import { ChampionPicker } from '../shared/ChampionPicker';
import { GameShell } from '../shared/GameShell';
import { PartyHowToPlay } from './PartyHowToPlay';

interface OnlineWavelengthProps {
  mode: 'online';
  view: WavelengthView;
  players: PlayerPublic[];
  myPlayerId: string;
  isHost: boolean;
  onAction: (action: PartyGameAction) => void;
  onReturnToLobby: () => void;
}

interface LocalWavelengthProps {
  mode: 'local';
  soundEnabled: boolean;
  onToggleSound: () => void;
  onBackToMenu: () => void;
}

type HextechWavelengthGameProps = OnlineWavelengthProps | LocalWavelengthProps;

function WavelengthDial({
  needle,
  targetCenter,
  interactive,
  onChange,
  extraNeedles,
}: {
  needle: number;
  targetCenter: number | null;
  interactive: boolean;
  onChange?: (val: number) => void;
  extraNeedles?: Array<{ label: string; value: number; color: string }>;
}) {
  const svgRef = useRef<SVGSVGElement | null>(null);

  const valToRad = (val: number) => Math.PI - (val / 100) * Math.PI;
  const polar = (val: number, r: number) => {
    const a = valToRad(val);
    return { x: 200 + r * Math.cos(a), y: 200 - r * Math.sin(a) };
  };

  const wedgePath = (center: number, halfWidth: number) => {
    const startVal = Math.max(0, center - halfWidth);
    const endVal = Math.min(100, center + halfWidth);
    const p1 = polar(startVal, 168);
    const p2 = polar(endVal, 168);
    return `M 200 200 L ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} A 168 168 0 0 1 ${p2.x.toFixed(
      1
    )} ${p2.y.toFixed(1)} Z`;
  };

  const handlePointer = (clientX: number, clientY: number) => {
    if (!interactive || !onChange || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height * (200 / 220);
    const dx = clientX - cx;
    const dy = Math.max(0, cy - clientY);
    const angle = Math.atan2(dy, dx); // 0 (right) .. PI (left)
    const val = Math.round(((Math.PI - angle) / Math.PI) * 100);
    onChange(Math.max(0, Math.min(100, val)));
  };

  const mainTip = polar(needle, 162);

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 400 220"
      className={`mx-auto w-full max-w-md select-none ${
        interactive ? 'cursor-pointer touch-none' : ''
      }`}
      onPointerDown={(e) => {
        if (!interactive) return;
        (e.currentTarget as Element).setPointerCapture(e.pointerId);
        handlePointer(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (!interactive || e.buttons === 0) return;
        handlePointer(e.clientX, e.clientY);
      }}
    >
      {/* Outer Semicircle Backdrop */}
      <path
        d="M 32 200 A 168 168 0 0 1 368 200 Z"
        fill="#010A13"
        stroke="#C89B3C"
        strokeWidth="3"
      />

      {/* Target Scoring Wedges */}
      {targetCenter !== null && (
        <g>
          <path d={wedgePath(targetCenter, 16)} fill="#3B82F6" opacity="0.45" />
          <path d={wedgePath(targetCenter, 10)} fill="#0AC8B9" opacity="0.65" />
          <path d={wedgePath(targetCenter, 4)} fill="#F59E0B" opacity="0.9" />
        </g>
      )}

      {/* Extra Competitive Needles */}
      {extraNeedles?.map((n) => {
        const tip = polar(n.value, 142);
        return (
          <line
            key={n.label}
            x1="200"
            y1="200"
            x2={tip.x}
            y2={tip.y}
            stroke={n.color}
            strokeWidth="3"
            strokeLinecap="round"
            opacity="0.75"
          />
        );
      })}

      {/* Main Needle */}
      <line
        x1="200"
        y1="200"
        x2={mainTip.x}
        y2={mainTip.y}
        stroke="#F0E6D2"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <circle cx="200" cy="200" r="14" fill="#C89B3C" stroke="#010A13" strokeWidth="3" />
    </svg>
  );
}

export function HextechWavelengthGame(props: HextechWavelengthGameProps) {
  if (props.mode === 'local') {
    return <LocalPassPlayWavelength {...props} />;
  }
  return <OnlineWavelength {...props} />;
}

function OnlineWavelength({
  view,
  players,
  myPlayerId,
  isHost,
  onAction,
  onReturnToLobby,
}: OnlineWavelengthProps) {
  const [localNeedle, setLocalNeedle] = useState(50);
  const lastSentRef = useRef(0);

  const playerMap = new Map(players.map((p) => [p.id, p]));
  const isPsychic = view.psychicId === myPlayerId;
  const psychicName = playerMap.get(view.psychicId)?.nickname ?? 'Psychic';
  const clueChamp = view.clueChampionId
    ? getChampionById(view.clueChampionId)
    : null;
  const isLocked = view.lockedPlayerIds.includes(myPlayerId);

  const displayNeedle =
    view.mode === 'coop'
      ? view.sharedNeedle
      : view.playerNeedles[myPlayerId] ?? localNeedle;

  const handleNeedleMove = (val: number) => {
    setLocalNeedle(val);
    const now = Date.now();
    if (now - lastSentRef.current > 50) {
      lastSentRef.current = now;
      onAction({ game: 'wavelength', type: 'MOVE_NEEDLE', value: val });
    }
  };

  if (view.phase === 'FINAL_PODIUM') {
    const sorted = [...players].sort((a, b) => b.score - a.score);
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-[#C89B3C]/45 bg-[#091428]/95 p-6 text-center">
        <Sparkles className="mx-auto h-8 w-8 text-[#C89B3C]" />
        <h2 className="mt-2 font-[var(--font-display)] text-2xl font-extrabold text-[#F0E6D2]">
          Wavelength Complete!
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
              <span className="font-[var(--font-mono)] font-bold text-[#0AC8B9]">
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
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <div className="rounded-2xl border border-[#C89B3C]/35 bg-[#091428]/90 p-5 text-center sm:p-6">
        <div className="flex items-center justify-between text-xs text-[#A09B8C]">
          <span>
            Round {view.roundIndex} / {view.totalRounds}
          </span>
          <span className="text-[#0AC8B9]">Psychic: {psychicName}</span>
        </div>

        {/* Spectrum Labels */}
        <div className="mt-4 grid grid-cols-2 gap-3 text-sm font-bold">
          <div className="rounded-xl border border-rose-400/35 bg-rose-500/10 p-3 text-rose-200">
            ← {view.prompt.left}
          </div>
          <div className="rounded-xl border border-cyan-400/35 bg-cyan-500/10 p-3 text-cyan-200">
            {view.prompt.right} →
          </div>
        </div>

        <div className="mt-5">
          <WavelengthDial
            needle={displayNeedle}
            targetCenter={view.targetCenter}
            interactive={view.phase === 'TEAM_GUESS' && !isPsychic && !isLocked}
            onChange={handleNeedleMove}
          />
        </div>

        {view.phase === 'PSYCHIC_CLUE' && (
          <div className="mt-4">
            {isPsychic ? (
              <div className="mx-auto max-w-md space-y-2">
                <p className="text-xs font-semibold text-[#C89B3C]">
                  You see the gold bullseye zone! Pick ONE champion that fits that spot:
                </p>
                <ChampionPicker
                  onSelect={(c) =>
                    onAction({
                      game: 'wavelength',
                      type: 'SUBMIT_CLUE',
                      champId: c.id,
                    })
                  }
                  placeholder="Choose a champion clue..."
                />
              </div>
            ) : (
              <p className="text-sm text-[#A09B8C]">
                {psychicName} is picking a champion clue for the target zone...
              </p>
            )}
          </div>
        )}

        {clueChamp && (
          <div className="mt-4 inline-flex items-center gap-3 rounded-xl border border-[#C89B3C]/50 bg-[#010A13]/85 px-4 py-2.5">
            <img
              src={getChampionIconUrl(clueChamp.id)}
              alt={clueChamp.name}
              className="h-10 w-10 rounded-lg object-cover"
            />
            <div className="text-left">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#C89B3C]">
                Psychic Clue
              </p>
              <p className="font-[var(--font-display)] text-lg font-bold text-[#F0E6D2]">
                {clueChamp.name}
              </p>
            </div>
          </div>
        )}

        {view.phase === 'TEAM_GUESS' && !isPsychic && (
          <div className="mt-4">
            <button
              type="button"
              disabled={isLocked}
              onClick={() =>
                onAction({
                  game: 'wavelength',
                  type: 'LOCK_GUESS',
                  value: displayNeedle,
                })
              }
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#0AC8B9] to-[#0891B2] px-6 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[#010A13] disabled:opacity-50"
            >
              <Lock className="h-3.5 w-3.5" />
              {isLocked ? 'Locked In!' : 'Lock In Needle'}
            </button>
          </div>
        )}

        {view.phase === 'REVEAL' && (
          <div className="mt-5 space-y-3 border-t border-white/10 pt-4">
            <p className="text-sm font-bold text-[#0AC8B9]">
              Target Revealed! Gold = 4 pts · Teal = 3 pts · Blue = 2 pts
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {players.map((p) => (
                <span
                  key={p.id}
                  className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold text-[#F0E6D2]"
                >
                  {p.nickname}: +{view.lastRoundPoints?.[p.id] ?? 0} ({p.score} total)
                </span>
              ))}
            </div>
            {isHost && (
              <button
                type="button"
                onClick={() => onAction({ game: 'wavelength', type: 'NEXT_ROUND' })}
                className="rounded-xl bg-gradient-to-r from-[#C89B3C] to-[#A67C2E] px-6 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[#010A13]"
              >
                {view.roundIndex >= view.totalRounds ? 'See Final Podium' : 'Next Round'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------- Local Pass-and-Play Wavelength ----------------
function LocalPassPlayWavelength({
  soundEnabled,
  onToggleSound,
  onBackToMenu,
}: LocalWavelengthProps) {
  const [showIntro, setShowIntro] = useState(true);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [phase, setPhase] = useState<'psychic' | 'guess' | 'reveal'>('psychic');
  const [prompt, setPrompt] = useState(
    () => WAVELENGTH_PROMPTS[Math.floor(Math.random() * WAVELENGTH_PROMPTS.length)]
  );
  const [target, setTarget] = useState(() => Math.round(12 + Math.random() * 76));
  const [hideTarget, setHideTarget] = useState(false);
  const [clueChamp, setClueChamp] = useState<ChampionRecord | null>(null);
  const [needle, setNeedle] = useState(50);
  const [totalScore, setTotalScore] = useState(0);

  const dist = Math.abs(needle - target);
  const roundPts = dist <= 4 ? 4 : dist <= 10 ? 3 : dist <= 16 ? 2 : 0;

  const nextLocalRound = () => {
    setPrompt(
      WAVELENGTH_PROMPTS[Math.floor(Math.random() * WAVELENGTH_PROMPTS.length)]
    );
    setTarget(Math.round(12 + Math.random() * 76));
    setClueChamp(null);
    setNeedle(50);
    setHideTarget(false);
    setPhase('psychic');
  };

  return (
    <GameShell
      title="Hextech Wavelength · Pass & Play"
      subtitle="Psychic peeks at the target, names 1 champion, group places the needle"
      accentColor="#0AC8B9"
      streak={totalScore}
      scoreLabel="Score"
      soundEnabled={soundEnabled}
      onToggleSound={onToggleSound}
      onBackToMenu={onBackToMenu}
      rightSlot={
        <button
          type="button"
          onClick={() => setShowRulesModal(true)}
          className="inline-flex items-center gap-1 rounded-full border border-[#C89B3C]/35 bg-white/5 px-3 py-1 text-xs font-semibold text-[#C89B3C] hover:border-[#C89B3C]"
        >
          <HelpCircle className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Rules</span>
        </button>
      }
    >
      {showIntro ? (
        <div className="flex flex-1 items-center py-4">
          <PartyHowToPlay
            gameId="wavelength"
            mode="local-intro"
            onContinueLocal={() => setShowIntro(false)}
          />
        </div>
      ) : (
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-4 py-2">
        <div className="rounded-2xl border border-[#C89B3C]/35 bg-[#091428]/90 p-5 text-center sm:p-6">
          <div className="grid grid-cols-2 gap-3 text-sm font-bold">
            <div className="rounded-xl border border-rose-400/35 bg-rose-500/10 p-3 text-rose-200">
              ← {prompt.left}
            </div>
            <div className="rounded-xl border border-cyan-400/35 bg-cyan-500/10 p-3 text-cyan-200">
              {prompt.right} →
            </div>
          </div>

          <div className="mt-5">
            <WavelengthDial
              needle={needle}
              targetCenter={
                phase === 'reveal' || (phase === 'psychic' && !hideTarget)
                  ? target
                  : null
              }
              interactive={phase === 'guess'}
              onChange={setNeedle}
            />
          </div>

          {phase === 'psychic' && (
            <div className="mt-4 space-y-3">
              <button
                type="button"
                onClick={() => setHideTarget((h) => !h)}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold text-[#C8C3B8]"
              >
                {hideTarget ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                {hideTarget ? 'Show Target to Psychic' : 'Hide Target'}
              </button>
              <div className="mx-auto max-w-md">
                <ChampionPicker
                  onSelect={(c) => {
                    setClueChamp(c);
                    setHideTarget(true);
                    setPhase('guess');
                  }}
                  placeholder="Psychic: pick 1 champion clue..."
                />
              </div>
            </div>
          )}

          {phase === 'guess' && clueChamp && (
            <div className="mt-4 space-y-4">
              <div className="inline-flex items-center gap-3 rounded-xl border border-[#C89B3C]/50 bg-[#010A13] px-4 py-2">
                <img
                  src={getChampionIconUrl(clueChamp.id)}
                  alt={clueChamp.name}
                  className="h-10 w-10 rounded-lg"
                />
                <span className="font-[var(--font-display)] text-lg font-bold text-[#F0E6D2]">
                  Clue: {clueChamp.name}
                </span>
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => {
                    setTotalScore((s) => s + roundPts);
                    setPhase('reveal');
                  }}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#0AC8B9] to-[#0891B2] px-6 py-2.5 text-sm font-extrabold uppercase tracking-wider text-[#010A13]"
                >
                  <Check className="h-4 w-4" /> Lock Needle &amp; Reveal
                </button>
              </div>
            </div>
          )}

          {phase === 'reveal' && (
            <div className="mt-4 space-y-3">
              <p className="font-[var(--font-display)] text-2xl font-extrabold text-[#C89B3C]">
                +{roundPts} Points!
              </p>
              <button
                type="button"
                onClick={nextLocalRound}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#C89B3C] to-[#A67C2E] px-6 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[#010A13]"
              >
                <RotateCcw className="h-4 w-4" /> Next Spectrum
              </button>
            </div>
          )}
        </div>
      </div>
      )}
      {showRulesModal && (
        <PartyHowToPlay
          gameId="wavelength"
          mode="modal"
          onCloseModal={() => setShowRulesModal(false)}
        />
      )}
    </GameShell>
  );
}
