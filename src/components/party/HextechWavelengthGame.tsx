import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Eye, EyeOff, HelpCircle, Lock, RotateCcw, Sparkles } from 'lucide-react';
import { WAVELENGTH_PROMPTS } from '../../data/wavelengthPrompts';
import { useBackgroundMusic } from '../../lib/bgm';
import { getChampionById } from '../../lib/datasets';
import { getChampionIconUrl } from '../../lib/ddragon';
import {
  playLockInSound,
  playPhaseStartSound,
  playRevealSound,
  playVictoryFanfareSound,
} from '../../lib/sound';
import type {
  PartyGameAction,
  PlayerPublic,
  WavelengthView,
} from '../../shared/partyProtocol';
import type { ChampionRecord } from '../../types/game';
import { GameShell } from '../shared/GameShell';
import { PartyHowToPlay } from './PartyHowToPlay';
import { PartyLeaderboard, type LeaderboardPlayerMeta } from './PartyLeaderboard';
import { WavelengthChampionBrowser } from './WavelengthChampionBrowser';

const PLAYER_NEEDLE_COLORS = [
  '#F43F5E',
  '#38BDF8',
  '#A855F7',
  '#22C55E',
  '#FB923C',
  '#FACC15',
  '#EC4899',
  '#2DD4BF',
];

function getPlayerInitials(nickname: string): string {
  const cleaned = nickname.trim();
  if (!cleaned) return '?';
  const parts = cleaned.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}

function pointsLabel(pts: number): string {
  if (pts >= 4) return '+4 Bullseye!';
  if (pts === 3) return '+3 Close';
  if (pts === 2) return '+2 Edge';
  return '+0 Miss';
}

interface ExtraNeedle {
  id: string;
  label: string;
  initials: string;
  value: number;
  color: string;
  isSelf?: boolean;
}

interface OnlineWavelengthProps {
  mode: 'online';
  view: WavelengthView;
  players: PlayerPublic[];
  myPlayerId: string;
  isHost: boolean;
  soundEnabled: boolean;
  onAction: (action: PartyGameAction) => void;
  onReturnToLobby: () => void;
}

interface LocalWavelengthProps {
  mode: 'local';
  soundEnabled: boolean;
  onToggleSound: () => void;
  musicEnabled: boolean;
  onToggleMusic: () => void;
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
  needle: number | null;
  targetCenter: number | null;
  interactive: boolean;
  onChange?: (val: number) => void;
  extraNeedles?: ExtraNeedle[];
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

  const mainTip = needle !== null ? polar(needle, 162) : null;

  // Stagger tip badge radii when multiple guesses land near each other
  const extraPositions = useMemo(() => {
    if (!extraNeedles || extraNeedles.length === 0) return [];
    const sorted = [...extraNeedles].sort((a, b) => a.value - b.value);
    const placed: Array<{ item: ExtraNeedle; badgeRadius: number }> = [];
    for (const item of sorted) {
      const nearbyCount = placed.filter((p) => Math.abs(p.item.value - item.value) <= 4).length;
      const badgeRadius = nearbyCount % 2 === 0 ? 150 : 120;
      placed.push({ item, badgeRadius });
    }
    return placed;
  }, [extraNeedles]);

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

      {/* Center Tick Guide */}
      <line
        x1="200"
        y1="32"
        x2="200"
        y2="46"
        stroke="#C89B3C"
        strokeWidth="1.5"
        opacity="0.45"
      />

      {/* Target Scoring Wedges */}
      {targetCenter !== null && (
        <g>
          <path d={wedgePath(targetCenter, 16)} fill="#3B82F6" opacity="0.45" />
          <path d={wedgePath(targetCenter, 10)} fill="#0AC8B9" opacity="0.65" />
          <path d={wedgePath(targetCenter, 4)} fill="#F59E0B" opacity="0.9" />
        </g>
      )}

      {/* Multi-player Reveal Needles */}
      {extraPositions.map(({ item, badgeRadius }) => {
        const lineTip = polar(item.value, 160);
        const badgePos = polar(item.value, badgeRadius);
        return (
          <g key={item.id}>
            <title>{`${item.label}: ${item.value}`}</title>
            <line
              x1="200"
              y1="200"
              x2={lineTip.x}
              y2={lineTip.y}
              stroke={item.color}
              strokeWidth={item.isSelf ? 4.5 : 3}
              strokeLinecap="round"
              opacity={item.isSelf ? 0.98 : 0.85}
            />
            <circle
              cx={badgePos.x}
              cy={badgePos.y}
              r={11}
              fill={item.color}
              stroke={item.isSelf ? '#F0E6D2' : '#010A13'}
              strokeWidth={item.isSelf ? 2.5 : 2}
            />
            <text
              x={badgePos.x}
              y={badgePos.y + 3.5}
              textAnchor="middle"
              fontSize="8.5"
              fontWeight="800"
              fill="#010A13"
            >
              {item.initials}
            </text>
          </g>
        );
      })}

      {/* Main Needle */}
      {mainTip && (
        <line
          x1="200"
          y1="200"
          x2={mainTip.x}
          y2={mainTip.y}
          stroke="#F0E6D2"
          strokeWidth="5"
          strokeLinecap="round"
        />
      )}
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
  soundEnabled,
  onAction,
  onReturnToLobby,
}: OnlineWavelengthProps) {
  const [localNeedle, setLocalNeedle] = useState(50);
  const lastSentRef = useRef(0);
  const prevPhaseRef = useRef<WavelengthView['phase']>(view.phase);

  // Always reset local guessing needle back to center (50) at the start of every round
  useEffect(() => {
    setLocalNeedle(50);
  }, [view.roundIndex]);

  // Trigger phase & reveal audio cues on transitions
  useEffect(() => {
    const prevPhase = prevPhaseRef.current;
    prevPhaseRef.current = view.phase;
    if (prevPhase === view.phase) return;

    if (view.phase === 'TEAM_GUESS') {
      playPhaseStartSound(soundEnabled);
    } else if (view.phase === 'REVEAL') {
      const myPts = view.lastRoundPoints?.[myPlayerId] ?? 0;
      playRevealSound(myPts >= 4 ? 'high' : myPts >= 2 ? 'mid' : 'low', soundEnabled);
    } else if (view.phase === 'FINAL_PODIUM') {
      playVictoryFanfareSound(soundEnabled);
    }
  }, [view.phase, view.lastRoundPoints, myPlayerId, soundEnabled]);

  const playerMap = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);
  const playerColorMap = useMemo(() => {
    const map = new Map<string, string>();
    players.forEach((p, idx) => {
      map.set(p.id, PLAYER_NEEDLE_COLORS[idx % PLAYER_NEEDLE_COLORS.length]);
    });
    return map;
  }, [players]);

  const isPsychic = view.psychicId === myPlayerId;
  const psychicName = playerMap.get(view.psychicId)?.nickname ?? 'Psychic';
  const clueChamp = view.clueChampionId
    ? getChampionById(view.clueChampionId)
    : null;
  const isLocked = view.lockedPlayerIds.includes(myPlayerId);

  const revealEntries = useMemo(() => {
    if (view.phase !== 'REVEAL' || view.mode !== 'competitive') return [];
    return players
      .filter((p) => p.id !== view.psychicId)
      .map((p) => ({
        player: p,
        value: view.playerNeedles[p.id] ?? 50,
        pts: view.lastRoundPoints?.[p.id] ?? 0,
        color: playerColorMap.get(p.id) ?? '#38BDF8',
        isSelf: p.id === myPlayerId,
      }));
  }, [view.phase, view.mode, view.psychicId, view.playerNeedles, view.lastRoundPoints, players, playerColorMap, myPlayerId]);

  const extraNeedles: ExtraNeedle[] | undefined =
    view.phase === 'REVEAL' && view.mode === 'competitive'
      ? revealEntries.map((e) => ({
          id: e.player.id,
          label: e.player.nickname,
          initials: getPlayerInitials(e.player.nickname),
          value: e.value,
          color: e.color,
          isSelf: e.isSelf,
        }))
      : undefined;

  let dialNeedle: number | null = null;
  if (view.mode === 'coop') {
    dialNeedle = view.sharedNeedle;
  } else if (view.phase === 'TEAM_GUESS' && !isPsychic) {
    dialNeedle = isLocked ? (view.playerNeedles[myPlayerId] ?? localNeedle) : localNeedle;
  }

  const handleNeedleMove = (val: number) => {
    setLocalNeedle(val);
    const now = Date.now();
    if (now - lastSentRef.current > 50) {
      lastSentRef.current = now;
      onAction({ game: 'wavelength', type: 'MOVE_NEEDLE', value: val });
    }
  };

  const leaderboardMeta = useMemo(() => {
    const meta: Record<string, LeaderboardPlayerMeta> = {};
    for (const p of players) {
      const isP = p.id === view.psychicId;
      const locked = view.lockedPlayerIds.includes(p.id);
      const pts = view.lastRoundPoints?.[p.id];
      const dotColor =
        view.phase === 'REVEAL' && view.mode === 'competitive' && !isP
          ? playerColorMap.get(p.id)
          : undefined;

      if (isP) {
        meta[p.id] = {
          badge: 'Psychic',
          badgeTone: 'gold',
          roundDelta: view.phase === 'REVEAL' ? pts ?? null : null,
        };
      } else if (view.phase === 'TEAM_GUESS') {
        meta[p.id] = {
          badge: locked ? 'Locked' : 'Guessing',
          badgeTone: locked ? 'emerald' : 'muted',
          checkmark: locked,
          highlighted: locked,
        };
      } else if (view.phase === 'REVEAL') {
        meta[p.id] = {
          dotColor,
          roundDelta: pts ?? null,
          highlighted: (pts ?? 0) > 0,
        };
      }
    }
    return meta;
  }, [players, view.psychicId, view.lockedPlayerIds, view.lastRoundPoints, view.phase, view.mode, playerColorMap]);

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
    <div className="mx-auto grid w-full max-w-5xl grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Main Wavelength Stage */}
      <div className="lg:col-span-8">
        <div className="rounded-2xl border border-[#C89B3C]/35 bg-[#091428]/90 p-5 text-center sm:p-6">
          <div className="flex items-center justify-between text-xs text-[#A09B8C]">
            <span>
              Round {view.roundIndex} / {view.totalRounds}
            </span>
            <span className="font-semibold text-[#0AC8B9]">
              Psychic: {psychicName}
            </span>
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
              needle={dialNeedle}
              targetCenter={view.targetCenter}
              interactive={view.phase === 'TEAM_GUESS' && !isPsychic && !isLocked}
              onChange={handleNeedleMove}
              extraNeedles={extraNeedles}
            />
          </div>

          {view.phase === 'PSYCHIC_CLUE' && (
            <div className="mt-4">
              {isPsychic ? (
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold text-[#C89B3C]">
                    You see the gold bullseye zone! Browse champions, tap to preview, then Lock In your clue:
                  </p>
                  <WavelengthChampionBrowser
                    resetKey={view.roundIndex}
                    onLockIn={(c) => {
                      playLockInSound(soundEnabled);
                      onAction({
                        game: 'wavelength',
                        type: 'SUBMIT_CLUE',
                        champId: c.id,
                      });
                    }}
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
                onClick={() => {
                  playLockInSound(soundEnabled);
                  onAction({
                    game: 'wavelength',
                    type: 'LOCK_GUESS',
                    value: view.mode === 'coop' ? view.sharedNeedle : localNeedle,
                  });
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#0AC8B9] to-[#0891B2] px-6 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[#010A13] disabled:opacity-50"
              >
                <Lock className="h-3.5 w-3.5" />
                {isLocked ? 'Locked In!' : 'Lock In Needle'}
              </button>
            </div>
          )}

          {view.phase === 'TEAM_GUESS' && isPsychic && (
            <p className="mt-4 text-xs text-[#A09B8C]">
              Waiting for players to lock in their guesses ({view.lockedPlayerIds.length}/
              {Math.max(1, players.length - 1)})...
            </p>
          )}

          {view.phase === 'REVEAL' && (
            <div className="mt-5 space-y-4 border-t border-white/10 pt-4">
              <p className="text-sm font-bold text-[#0AC8B9]">
                Target Revealed ({view.targetCenter})! Gold = 4 pts · Teal = 3 pts · Blue = 2 pts
              </p>

              {view.mode === 'competitive' ? (
                <div className="mx-auto max-w-lg space-y-2 text-left">
                  <p className="text-[11px] font-bold uppercase tracking-widest text-[#A09B8C]">
                    Player Guesses
                  </p>
                  {revealEntries.map((entry) => (
                    <div
                      key={entry.player.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#010A13]/80 px-3 py-2 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className="h-3 w-3 shrink-0 rounded-full border border-white/30"
                          style={{ backgroundColor: entry.color }}
                        />
                        <img
                          src={getChampionIconUrl(entry.player.avatarChampId)}
                          alt={entry.player.nickname}
                          className="h-6 w-6 shrink-0 rounded-md object-cover"
                        />
                        <span className="truncate font-bold text-[#F0E6D2]">
                          {entry.player.nickname}
                          {entry.isSelf ? ' (You)' : ''}
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-2.5 font-[var(--font-mono)]">
                        <span className="text-[#A09B8C]">Dial {entry.value}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                            entry.pts >= 4
                              ? 'bg-[#C89B3C]/25 text-[#C89B3C]'
                              : entry.pts > 0
                                ? 'bg-[#0AC8B9]/20 text-[#0AC8B9]'
                                : 'bg-white/5 text-[#7E7A6E]'
                          }`}
                        >
                          {pointsLabel(entry.pts)}
                        </span>
                      </div>
                    </div>
                  ))}
                  <div className="flex items-center justify-between rounded-xl border border-[#C89B3C]/30 bg-[#C89B3C]/10 px-3 py-2 text-xs">
                    <span className="font-bold text-[#C89B3C]">
                      Psychic ({psychicName})
                    </span>
                    <span className="font-[var(--font-mono)] font-bold text-[#C89B3C]">
                      +{view.lastRoundPoints?.[view.psychicId] ?? 0} pts (best guess)
                    </span>
                  </div>
                </div>
              ) : (
                <div className="mx-auto max-w-md rounded-xl border border-[#0AC8B9]/35 bg-[#010A13]/80 px-4 py-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#F0E6D2]">
                      Team Guess: <span className="font-[var(--font-mono)] text-[#0AC8B9]">{view.sharedNeedle}</span>
                    </span>
                    <span className="font-[var(--font-mono)] font-bold text-[#C89B3C]">
                      +{view.lastRoundPoints?.[myPlayerId] ?? 0} pts each
                    </span>
                  </div>
                </div>
              )}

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

      {/* Live Leaderboard */}
      <div className="lg:col-span-4">
        <PartyLeaderboard
          players={players}
          myPlayerId={myPlayerId}
          playerMeta={leaderboardMeta}
        />
      </div>
    </div>
  );
}

// ---------------- Local Pass-and-Play Wavelength ----------------
function LocalPassPlayWavelength({
  soundEnabled,
  onToggleSound,
  musicEnabled,
  onToggleMusic,
  onBackToMenu,
}: LocalWavelengthProps) {
  const [showIntro, setShowIntro] = useState(true);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [roundCount, setRoundCount] = useState(1);
  const [phase, setPhase] = useState<'psychic' | 'guess' | 'reveal'>('psychic');
  const [prompt, setPrompt] = useState(
    () => WAVELENGTH_PROMPTS[Math.floor(Math.random() * WAVELENGTH_PROMPTS.length)]
  );
  const [target, setTarget] = useState(() => Math.round(12 + Math.random() * 76));
  const [hideTarget, setHideTarget] = useState(false);
  const [clueChamp, setClueChamp] = useState<ChampionRecord | null>(null);
  const [needle, setNeedle] = useState(50);
  const [totalScore, setTotalScore] = useState(0);

  useBackgroundMusic(true, musicEnabled);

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
    setRoundCount((c) => c + 1);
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
      musicEnabled={musicEnabled}
      onToggleMusic={onToggleMusic}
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
              <WavelengthChampionBrowser
                resetKey={roundCount}
                onLockIn={(c) => {
                  playLockInSound(soundEnabled);
                  setClueChamp(c);
                  setHideTarget(true);
                  setPhase('guess');
                }}
              />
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
                    playRevealSound(
                      roundPts >= 4 ? 'high' : roundPts >= 2 ? 'mid' : 'low',
                      soundEnabled
                    );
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
