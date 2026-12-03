import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, Flag, Flame, HelpCircle, RotateCcw, ShieldAlert, Sparkles, X } from 'lucide-react';
import { CHAMPIONS, loadChampionDetails } from '../../lib/datasets';
import {
  createAbilityQuestion,
  type AbilityQuestion,
  type AbilitySlot,
} from '../../lib/games/ability';
import { createRng, generateShortSeed } from '../../lib/rng';
import { playClickSound, playCorrectSound, playWrongSound } from '../../lib/sound';
import type { ChampionDetailRecord, ChampionRecord } from '../../types/game';
import { ChampionPicker } from '../shared/ChampionPicker';
import { GameShell } from '../shared/GameShell';

interface AbilityGuesserGameProps {
  bestScore: number;
  seed?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onScoreUpdate: (score: number) => void;
  onBackToMenu: () => void;
}

const SLOT_LABELS: { key: AbilitySlot; label: string }[] = [
  { key: 'P', label: 'Passive' },
  { key: 'Q', label: 'Q' },
  { key: 'W', label: 'W' },
  { key: 'E', label: 'E' },
  { key: 'R', label: 'R' },
];

export function AbilityGuesserGame({
  bestScore,
  seed,
  soundEnabled,
  onToggleSound,
  onScoreUpdate,
  onBackToMenu,
}: AbilityGuesserGameProps) {
  const [details, setDetails] = useState<Record<string, ChampionDetailRecord> | null>(null);
  const [hardMode, setHardMode] = useState(false);
  const [streak, setStreak] = useState(0);
  const [guesses, setGuesses] = useState<ChampionRecord[]>([]);
  const [status, setStatus] = useState<'playing' | 'won' | 'lost'>('playing');
  const [revealedHints, setRevealedHints] = useState<{
    regionRole: boolean;
    slot: boolean;
    abilityName: boolean;
  }>({ regionRole: false, slot: false, abilityName: false });
  const [bonusSlotGuess, setBonusSlotGuess] = useState<AbilitySlot | null>(null);
  const [seedCopied, setSeedCopied] = useState(false);
  const [activeSeed, setActiveSeed] = useState(() => seed || generateShortSeed());

  const usedKeysRef = useRef<Set<string>>(new Set());
  const rngRef = useRef<() => number>(createRng(`ability:${activeSeed}`));
  const [question, setQuestion] = useState<AbilityQuestion | null>(null);

  useEffect(() => {
    let cancelled = false;
    void loadChampionDetails().then((loaded) => {
      if (cancelled) return;
      setDetails(loaded);
      const q = createAbilityQuestion(CHAMPIONS, loaded, usedKeysRef.current, rngRef.current);
      usedKeysRef.current.add(`${q.champ.id}:${q.slot}`);
      setQuestion(q);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const disabledIds = useMemo(() => new Set(guesses.map((g) => g.id)), [guesses]);

  const nextRound = useCallback(
    (resetStreak = false) => {
      if (!details) return;
      playClickSound(soundEnabled);
      if (resetStreak) {
        setStreak(0);
        const freshSeed = generateShortSeed();
        setActiveSeed(freshSeed);
        usedKeysRef.current = new Set();
        rngRef.current = createRng(`ability:${freshSeed}`);
      }
      const q = createAbilityQuestion(CHAMPIONS, details, usedKeysRef.current, rngRef.current);
      usedKeysRef.current.add(`${q.champ.id}:${q.slot}`);
      setQuestion(q);
      setGuesses([]);
      setStatus('playing');
      setRevealedHints({ regionRole: false, slot: false, abilityName: false });
      setBonusSlotGuess(null);
    },
    [details, soundEnabled]
  );

  const handleGuess = (champ: ChampionRecord) => {
    if (!question || status !== 'playing') return;
    const nextGuesses = [champ, ...guesses];
    setGuesses(nextGuesses);

    if (champ.id === question.champ.id) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setStatus('won');
      onScoreUpdate(nextStreak);
      playCorrectSound(nextStreak, soundEnabled);
    } else {
      playWrongSound(soundEnabled);
    }
  };

  const handleGiveUp = () => {
    if (!question || status !== 'playing') return;
    setStatus('lost');
    playWrongSound(soundEnabled);
  };

  const handleBonusSlot = (slot: AbilitySlot) => {
    if (!question || status !== 'won' || bonusSlotGuess !== null) return;
    setBonusSlotGuess(slot);
    if (slot === question.slot) {
      const boosted = streak + 1;
      setStreak(boosted);
      onScoreUpdate(boosted);
      playCorrectSound(boosted, soundEnabled);
    } else {
      playWrongSound(soundEnabled);
    }
  };

  const handleShareSeed = () => {
    const url = `${window.location.origin}${window.location.pathname}#game/ability?seed=${activeSeed}`;
    void navigator.clipboard?.writeText(url);
    setSeedCopied(true);
    window.setTimeout(() => setSeedCopied(false), 1800);
  };

  const misses = status === 'won' ? guesses.length - 1 : guesses.length;
  const nextHintAt = misses < 3 ? 3 : misses < 5 ? 5 : misses < 7 ? 7 : null;

  return (
    <GameShell
      title="Ability / Passive Guesser"
      subtitle="Identify the champion from a single ability icon"
      accentColor="#0AC8B9"
      streak={streak}
      best={Math.max(bestScore, streak)}
      soundEnabled={soundEnabled}
      onToggleSound={onToggleSound}
      onBackToMenu={onBackToMenu}
      onShareSeed={handleShareSeed}
      seedCopied={seedCopied}
      centerSlot={
        <div className="inline-flex rounded-full border border-white/15 bg-[#091428] p-0.5 text-xs">
          <button
            type="button"
            onClick={() => {
              playClickSound(soundEnabled);
              setHardMode(false);
            }}
            className={`rounded-full px-3.5 py-1 font-semibold transition ${
              !hardMode ? 'bg-[#0AC8B9] text-[#010A13]' : 'text-[#A09B8C] hover:text-[#F0E6D2]'
            }`}
          >
            Normal
          </button>
          <button
            type="button"
            onClick={() => {
              playClickSound(soundEnabled);
              setHardMode(true);
            }}
            className={`inline-flex items-center gap-1 rounded-full px-3.5 py-1 font-semibold transition ${
              hardMode ? 'bg-[#EF4444] text-white' : 'text-[#A09B8C] hover:text-[#F0E6D2]'
            }`}
          >
            <Flame className="h-3 w-3" />
            Hard Mode
          </button>
        </div>
      }
    >
      {!question ? (
        <div className="flex flex-1 items-center justify-center">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#0AC8B9]/30 border-t-[#0AC8B9]" />
        </div>
      ) : (
        <div className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center gap-5 py-2">
          <div className="w-full rounded-2xl border border-[#C89B3C]/30 bg-[#091428]/85 p-6 text-center shadow-[0_18px_50px_rgba(0,0,0,0.55)]">
            <div className="mb-4 flex items-center justify-between text-xs font-semibold text-[#A09B8C]">
              <span>
                Misses: {misses}
                {nextHintAt !== null && status === 'playing'
                  ? ` · Next hint at ${nextHintAt}`
                  : ''}
              </span>
              <span className="font-[var(--font-mono)] text-[#0AC8B9]">
                {hardMode ? 'GRAYSCALE + ROTATED' : 'STANDARD'}
              </span>
            </div>

            <div className="mx-auto flex h-32 w-32 items-center justify-center overflow-hidden rounded-2xl border-2 border-[#C89B3C]/60 bg-[#010A13] p-2 shadow-[0_0_32px_rgba(10,200,185,0.2)]">
              <img
                src={question.iconUrl}
                alt="Mystery Ability"
                className="h-full w-full rounded-xl object-cover transition-all duration-500"
                style={
                  hardMode && status === 'playing'
                    ? {
                        filter: 'grayscale(100%) contrast(1.15)',
                        transform: `rotate(${question.rotationDeg}deg)`,
                      }
                    : undefined
                }
              />
            </div>

            {/* Delayed Click-to-Reveal Hints */}
            {status === 'playing' && misses >= 3 && (
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs">
                {revealedHints.regionRole ? (
                  <span className="rounded-full border border-[#0AC8B9]/40 bg-[#0AC8B9]/10 px-3 py-1 font-semibold text-[#0AC8B9]">
                    {question.champ.region} · {question.champ.positions.join('/')}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      playClickSound(soundEnabled);
                      setRevealedHints((h) => ({ ...h, regionRole: true }));
                    }}
                    className="inline-flex items-center gap-1 rounded-full border border-[#0AC8B9]/40 bg-[#0AC8B9]/10 px-3 py-1 font-semibold text-[#0AC8B9] hover:bg-[#0AC8B9]/20"
                  >
                    <HelpCircle className="h-3.5 w-3.5" />
                    Reveal Region &amp; Role
                  </button>
                )}

                {misses >= 5 &&
                  (revealedHints.slot ? (
                    <span className="rounded-full border border-[#C89B3C]/40 bg-[#C89B3C]/10 px-3 py-1 font-semibold text-[#F0E6D2]">
                      Slot: {question.slot === 'P' ? 'Passive' : `${question.slot} Ability`}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        playClickSound(soundEnabled);
                        setRevealedHints((h) => ({ ...h, slot: true }));
                      }}
                      className="inline-flex items-center gap-1 rounded-full border border-[#C89B3C]/40 bg-[#C89B3C]/10 px-3 py-1 font-semibold text-[#C89B3C] hover:bg-[#C89B3C]/20"
                    >
                      <HelpCircle className="h-3.5 w-3.5" />
                      Reveal Ability Slot
                    </button>
                  ))}

                {misses >= 7 &&
                  (revealedHints.abilityName ? (
                    <span className="rounded-full border border-white/20 bg-white/5 px-3 py-1 font-semibold text-[#F0E6D2]">
                      Name: {question.abilityName}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        playClickSound(soundEnabled);
                        setRevealedHints((h) => ({ ...h, abilityName: true }));
                      }}
                      className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/5 px-3 py-1 font-semibold text-[#C8C3B8] hover:border-[#C89B3C]"
                    >
                      <HelpCircle className="h-3.5 w-3.5" />
                      Reveal Ability Name
                    </button>
                  ))}
              </div>
            )}

            {status === 'playing' ? (
              <div className="mt-5 space-y-3">
                <ChampionPicker
                  onSelect={handleGuess}
                  disabledIds={disabledIds}
                  autoFocus
                  placeholder="Guess the champion..."
                />
                {misses >= 1 && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleGiveUp}
                      className="inline-flex items-center gap-1.5 rounded-full border border-red-500/35 bg-red-500/10 px-3.5 py-1 text-xs font-semibold text-red-200 transition hover:bg-red-500/20"
                    >
                      <Flag className="h-3.5 w-3.5" />
                      Give Up
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-5 rounded-xl border border-white/10 bg-[#010A13]/75 p-4">
                <div className="flex items-center justify-center gap-2">
                  {status === 'won' ? (
                    <Check className="h-5 w-5 text-emerald-400" />
                  ) : (
                    <ShieldAlert className="h-5 w-5 text-red-400" />
                  )}
                  <span className="font-[var(--font-display)] text-xl font-bold text-[#F0E6D2]">
                    {question.champ.name}
                  </span>
                  <span className="rounded-md bg-[#C89B3C]/20 px-2 py-0.5 font-[var(--font-mono)] text-xs font-bold text-[#C89B3C]">
                    {question.slot === 'P' ? 'Passive' : question.slot}
                  </span>
                </div>
                <p className="mt-1 text-sm font-semibold text-[#0AC8B9]">
                  {question.abilityName}
                </p>
                <p className="mt-1.5 line-clamp-3 text-xs text-[#A09B8C]">
                  {question.description}
                </p>

                {status === 'won' && !revealedHints.slot && (
                  <div className="mt-4 border-t border-white/10 pt-3">
                    <p className="mb-2 flex items-center justify-center gap-1 text-xs font-semibold text-[#C89B3C]">
                      <Sparkles className="h-3.5 w-3.5" />
                      Bonus +1 Streak: Which ability key is this?
                    </p>
                    <div className="flex justify-center gap-2">
                      {SLOT_LABELS.map((s) => {
                        const picked = bonusSlotGuess === s.key;
                        const isAnswer = question.slot === s.key;
                        let cls =
                          'border-white/15 bg-white/5 text-[#F0E6D2] hover:border-[#C89B3C]';
                        if (bonusSlotGuess !== null) {
                          if (isAnswer) cls = 'border-emerald-400 bg-emerald-500/20 text-emerald-300';
                          else if (picked) cls = 'border-red-400 bg-red-500/20 text-red-300';
                          else cls = 'border-white/10 bg-white/5 text-[#7E7A6E]';
                        }
                        return (
                          <button
                            key={s.key}
                            type="button"
                            disabled={bonusSlotGuess !== null}
                            onClick={() => handleBonusSlot(s.key)}
                            className={`rounded-lg border px-3 py-1.5 font-[var(--font-mono)] text-xs font-bold transition ${cls}`}
                          >
                            {s.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => nextRound(status === 'lost')}
                  className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#C89B3C] to-[#A67C2E] px-5 py-2.5 text-sm font-extrabold uppercase tracking-wider text-[#010A13] transition hover:brightness-110"
                >
                  {status === 'won' ? (
                    <>
                      Next Ability <ArrowRight className="h-4 w-4" />
                    </>
                  ) : (
                    <>
                      <RotateCcw className="h-4 w-4" /> Try Again
                    </>
                  )}
                </button>
              </div>
            )}
          </div>

          {guesses.length > 0 && (
            <div className="w-full space-y-2">
              {guesses.map((g) => {
                const ok = g.id === question.champ.id;
                return (
                  <div
                    key={g.id}
                    className={`flex items-center justify-between rounded-xl border px-3.5 py-2 text-sm ${
                      ok
                        ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200'
                        : 'border-red-500/30 bg-red-500/10 text-red-200'
                    }`}
                  >
                    <span className="font-semibold">{g.name}</span>
                    {ok ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </GameShell>
  );
}
