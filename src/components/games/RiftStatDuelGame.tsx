import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronUp, RotateCcw, X } from 'lucide-react';
import { CHAMPIONS, loadChampionDetails } from '../../lib/datasets';
import {
  STAT_METAS,
  createStatDuelRound,
  type StatCategoryKey,
  type StatDuelRound,
} from '../../lib/games/statDuel';
import { createRng, generateShortSeed } from '../../lib/rng';
import { playClickSound, playCorrectSound, playWrongSound } from '../../lib/sound';
import type { ChampionDetailRecord, GuessDirection } from '../../types/game';
import { GameShell } from '../shared/GameShell';
import { SplashImage } from '../SplashImage';

function RollingStatValue({
  target,
  formatter,
  finalDisplay,
}: {
  target: number;
  formatter: (val: number) => string;
  finalDisplay: string;
}) {
  const [text, setText] = useState(() => formatter(0));

  useEffect(() => {
    let rafId = 0;
    const start = performance.now();
    const duration = 640;

    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      if (progress >= 1) {
        setText(finalDisplay);
        return;
      }
      setText(formatter(target * eased));
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [target, formatter, finalDisplay]);

  return <span className="tabular-nums">{text}</span>;
}

interface RiftStatDuelGameProps {
  bestScore: number;
  seed?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onScoreUpdate: (score: number) => void;
  onBackToMenu: () => void;
}

export function RiftStatDuelGame({
  bestScore,
  seed,
  soundEnabled,
  onToggleSound,
  onScoreUpdate,
  onBackToMenu,
}: RiftStatDuelGameProps) {
  const [details, setDetails] = useState<Record<string, ChampionDetailRecord> | null>(null);
  const [statFilter, setStatFilter] = useState<StatCategoryKey>('mixed');
  const [round, setRound] = useState<StatDuelRound | null>(null);
  const [phase, setPhase] = useState<'idle' | 'revealing' | 'correct' | 'wrong'>('idle');
  const [streak, setStreak] = useState(0);
  const [activeSeed, setActiveSeed] = useState(() => seed || generateShortSeed());
  const [seedCopied, setSeedCopied] = useState(false);

  const rngRef = useRef<() => number>(createRng(`stat-duel:${activeSeed}`));
  const timerRef = useRef<number[]>([]);

  const clearTimers = () => {
    for (const id of timerRef.current) window.clearTimeout(id);
    timerRef.current = [];
  };

  useEffect(() => () => clearTimers(), []);

  useEffect(() => {
    let cancelled = false;
    void loadChampionDetails().then((loaded) => {
      if (cancelled) return;
      setDetails(loaded);
      setRound(createStatDuelRound('mixed', CHAMPIONS, loaded, rngRef.current));
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleFilterChange = (next: StatCategoryKey) => {
    if (!details) return;
    clearTimers();
    playClickSound(soundEnabled);
    setStatFilter(next);
    setPhase('idle');
    setStreak(0);
    setRound(createStatDuelRound(next, CHAMPIONS, details, rngRef.current));
  };

  const handleGuess = useCallback(
    (direction: GuessDirection) => {
      if (!round || !details || phase !== 'idle') return;
      const isRightHigher = round.right.value > round.left.value;
      const correct = direction === 'higher' ? isRightHigher : !isRightHigher;

      setPhase('revealing');
      const t1 = window.setTimeout(() => {
        if (correct) {
          const nextStreak = streak + 1;
          setStreak(nextStreak);
          onScoreUpdate(nextStreak);
          setPhase('correct');
          playCorrectSound(nextStreak, soundEnabled);

          const t2 = window.setTimeout(() => {
            setRound(
              createStatDuelRound(
                statFilter,
                CHAMPIONS,
                details,
                rngRef.current,
                statFilter === 'mixed' ? undefined : round.right.champ.id
              )
            );
            setPhase('idle');
          }, 950);
          timerRef.current.push(t2);
        } else {
          setPhase('wrong');
          playWrongSound(soundEnabled);
        }
      }, 750);
      timerRef.current.push(t1);
    },
    [details, onScoreUpdate, phase, round, soundEnabled, statFilter, streak]
  );

  const handleRestart = () => {
    if (!details) return;
    clearTimers();
    playClickSound(soundEnabled);
    const freshSeed = generateShortSeed();
    setActiveSeed(freshSeed);
    rngRef.current = createRng(`stat-duel:${freshSeed}`);
    setStreak(0);
    setPhase('idle');
    setRound(createStatDuelRound(statFilter, CHAMPIONS, details, rngRef.current));
  };

  const handleShareSeed = () => {
    const url = `${window.location.origin}${window.location.pathname}#game/stat-duel?seed=${activeSeed}`;
    void navigator.clipboard?.writeText(url);
    setSeedCopied(true);
    window.setTimeout(() => setSeedCopied(false), 1800);
  };

  const formatAnim = (val: number) => {
    if (!round) return String(val);
    if (round.stat.key === 'ultCooldown') return `${Math.round(val)}s`;
    if (round.stat.key === 'hp') return `${Math.round(val)} HP`;
    if (round.stat.key === 'movespeed') return `${Math.round(val)} MS`;
    return String(Math.round(val * 10) / 10);
  };

  return (
    <GameShell
      title="Rift Stat Duel"
      subtitle="Compare League base stats & Rank 1 Ult cooldowns"
      accentColor="#3B82F6"
      streak={streak}
      best={Math.max(bestScore, streak)}
      soundEnabled={soundEnabled}
      onToggleSound={onToggleSound}
      onBackToMenu={onBackToMenu}
      onShareSeed={handleShareSeed}
      seedCopied={seedCopied}
      centerSlot={
        <select
          value={statFilter}
          onChange={(e) => handleFilterChange(e.target.value as StatCategoryKey)}
          className="rounded-full border border-white/15 bg-[#091428] px-3.5 py-1.5 text-xs font-semibold text-[#F0E6D2] focus:border-[#0AC8B9] focus:outline-none"
        >
          <option value="mixed">Mixed Rift Stats</option>
          {STAT_METAS.map((m) => (
            <option key={m.key} value={m.key}>
              {m.label}
            </option>
          ))}
        </select>
      }
    >
      {!round ? (
        <div className="flex flex-1 items-center justify-center">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#3B82F6]/30 border-t-[#3B82F6]" />
        </div>
      ) : (
        <div className="relative flex flex-1 flex-col justify-center gap-4 py-2">
          <div className="text-center">
            <span className="inline-block rounded-full border border-[#3B82F6]/40 bg-[#3B82F6]/15 px-3.5 py-1 text-xs font-bold uppercase tracking-[0.16em] text-[#60A5FA]">
              {round.stat.label}
            </span>
          </div>

          <div className="relative grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Left Champion */}
            <div className="relative flex min-h-[260px] flex-col justify-end overflow-hidden rounded-2xl border border-[#C89B3C]/35 bg-[#091428] p-6 sm:min-h-[340px]">
              <SplashImage
                champId={round.left.champ.id}
                alt={round.left.champ.name}
                className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[50%_20%]"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#010A13] via-[#010A13]/65 to-transparent" />
              <div className="relative z-10 text-center">
                <p className="text-xs font-semibold uppercase tracking-widest text-[#A09B8C]">
                  {round.left.champ.positions.join(' / ')}
                </p>
                <h2 className="font-[var(--font-display)] text-3xl font-extrabold text-[#F0E6D2]">
                  {round.left.champ.name}
                </h2>
                {round.left.note && (
                  <p className="text-xs text-[#0AC8B9]">{round.left.note}</p>
                )}
                <p className="mt-2 font-[var(--font-mono)] text-4xl font-extrabold text-[#C89B3C]">
                  {round.left.displayValue}
                </p>
              </div>
            </div>

            {/* Right Champion */}
            <div className="relative flex min-h-[260px] flex-col justify-end overflow-hidden rounded-2xl border border-[#0AC8B9]/35 bg-[#091428] p-6 sm:min-h-[340px]">
              <SplashImage
                champId={round.right.champ.id}
                alt={round.right.champ.name}
                className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[50%_20%]"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#010A13] via-[#010A13]/70 to-transparent" />
              <div className="relative z-10 text-center">
                <p className="text-xs font-semibold uppercase tracking-widest text-[#A09B8C]">
                  {round.right.champ.positions.join(' / ')}
                </p>
                <h2 className="font-[var(--font-display)] text-3xl font-extrabold text-[#F0E6D2]">
                  {round.right.champ.name}
                </h2>
                {round.right.note && (
                  <p className="text-xs text-[#0AC8B9]">{round.right.note}</p>
                )}

                {phase === 'idle' ? (
                  <div className="mt-3">
                    <p className="mb-2.5 text-xs text-[#C8C3B8]">
                      {round.stat.prompt} than{' '}
                      <strong className="text-[#F0E6D2]">{round.left.champ.name}</strong>?
                    </p>
                    <div className="flex justify-center gap-3">
                      <button
                        type="button"
                        onClick={() => handleGuess('higher')}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/50 bg-emerald-500/20 px-5 py-2.5 text-sm font-bold text-emerald-200 transition hover:bg-emerald-500/35"
                      >
                        <ChevronUp className="h-4 w-4" /> Higher
                      </button>
                      <button
                        type="button"
                        onClick={() => handleGuess('lower')}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/50 bg-rose-500/20 px-5 py-2.5 text-sm font-bold text-rose-200 transition hover:bg-rose-500/35"
                      >
                        <ChevronDown className="h-4 w-4" /> Lower
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-2">
                    <p className="font-[var(--font-mono)] text-4xl font-extrabold text-[#0AC8B9]">
                      <RollingStatValue
                        target={round.right.value}
                        formatter={formatAnim}
                        finalDisplay={round.right.displayValue}
                      />
                    </p>
                    {phase === 'correct' && (
                      <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-emerald-500/25 px-3 py-0.5 text-xs font-bold text-emerald-300">
                        <Check className="h-3.5 w-3.5" /> Correct!
                      </span>
                    )}
                    {phase === 'wrong' && (
                      <div className="mt-3 flex flex-col items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-500/25 px-3 py-0.5 text-xs font-bold text-red-300">
                          <X className="h-3.5 w-3.5" /> Streak Ended at {streak}
                        </span>
                        <button
                          type="button"
                          onClick={handleRestart}
                          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#C89B3C] to-[#A67C2E] px-5 py-2 text-xs font-extrabold uppercase tracking-wider text-[#010A13]"
                        >
                          <RotateCcw className="h-3.5 w-3.5" /> Play Again
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </GameShell>
  );
}
