import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Flame,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { getCategoryMeta, pickInitialItem, pickNextChallenger } from '../lib/categories';
import { preloadSplash } from '../lib/ddragon';
import { getRankForScore } from '../lib/ranks';
import { playClickSound, playCorrectSound, playWrongSound } from '../lib/sound';
import type {
  CategoryId,
  GuessDirection,
  RoundPhase,
  RunHistoryEntry,
  TriviaItem,
} from '../types/game';
import { AnimatedValue } from './AnimatedValue';
import { GameOverModal } from './GameOverModal';
import { SplashImage } from './SplashImage';

interface HigherLowerGameProps {
  categoryId: CategoryId;
  bestScore: number;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onScoreUpdate: (score: number) => void;
  onBackToMenu: () => void;
}

interface RoundDeck {
  left: TriviaItem;
  right: TriviaItem;
  next: TriviaItem;
}

function createInitialDeck(categoryId: CategoryId): { deck: RoundDeck; used: Set<string> } {
  const used = new Set<string>();
  const left = pickInitialItem(categoryId);
  used.add(left.id);
  const right = pickNextChallenger(categoryId, left, used);
  used.add(right.id);
  const next = pickNextChallenger(categoryId, right, used);
  used.add(next.id);
  return { deck: { left, right, next }, used };
}

export function HigherLowerGame({
  categoryId,
  bestScore,
  soundEnabled,
  onToggleSound,
  onScoreUpdate,
  onBackToMenu,
}: HigherLowerGameProps) {
  const category = getCategoryMeta(categoryId);

  const initialRef = useRef<{ deck: RoundDeck; used: Set<string> } | null>(null);
  if (!initialRef.current) {
    initialRef.current = createInitialDeck(categoryId);
  }

  const [deck, setDeck] = useState<RoundDeck>(initialRef.current.deck);
  const usedIdsRef = useRef<Set<string>>(initialRef.current.used);

  const [phase, setPhase] = useState<RoundPhase>('idle');
  const [score, setScore] = useState(0);
  const [sessionBest, setSessionBest] = useState(bestScore);
  const [isNewBest, setIsNewBest] = useState(false);
  const [showGameOver, setShowGameOver] = useState(false);
  const [history, setHistory] = useState<RunHistoryEntry[]>([]);
  const [pendingGuessCorrect, setPendingGuessCorrect] = useState<boolean>(false);

  const timersRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  // Preload visible and upcoming splashes
  useEffect(() => {
    preloadSplash(deck.left.champId, deck.left.skinNum);
    preloadSplash(deck.right.champId, deck.right.skinNum);
    preloadSplash(deck.next.champId, deck.next.skinNum);
  }, [deck]);

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  const handleRestart = useCallback(() => {
    clearTimers();
    playClickSound(soundEnabled);
    const fresh = createInitialDeck(categoryId);
    usedIdsRef.current = fresh.used;
    setDeck(fresh.deck);
    setScore(0);
    setIsNewBest(false);
    setHistory([]);
    setShowGameOver(false);
    setPhase('idle');
  }, [categoryId, clearTimers, soundEnabled]);

  const handleGuess = useCallback(
    (direction: GuessDirection) => {
      if (phase !== 'idle' || showGameOver) return;

      playClickSound(soundEnabled);

      const isCorrect =
        direction === 'higher'
          ? deck.right.value >= deck.left.value
          : deck.right.value <= deck.left.value;

      setPendingGuessCorrect(isCorrect);
      setPhase('revealing');
    },
    [deck.left.value, deck.right.value, phase, showGameOver, soundEnabled]
  );

  const handleRevealComplete = useCallback(() => {
    if (phase !== 'revealing') return;

    if (pendingGuessCorrect) {
      const nextScore = score + 1;
      setScore(nextScore);
      setHistory((prev) => [...prev, { item: deck.right, guessedCorrectly: true }]);
      onScoreUpdate(nextScore);

      if (nextScore > sessionBest) {
        setSessionBest(nextScore);
        setIsNewBest(true);
      }

      playCorrectSound(nextScore, soundEnabled);
      setPhase('correct');

      const slideTimer = window.setTimeout(() => {
        setPhase('sliding');

        const commitTimer = window.setTimeout(() => {
          const freshNext = pickNextChallenger(categoryId, deck.next, usedIdsRef.current);
          usedIdsRef.current.add(freshNext.id);
          setDeck((prev) => ({
            left: prev.right,
            right: prev.next,
            next: freshNext,
          }));
          setPhase('idle');
        }, 480);

        timersRef.current.push(commitTimer);
      }, 650);

      timersRef.current.push(slideTimer);
    } else {
      playWrongSound(soundEnabled);
      setPhase('wrong');

      const modalTimer = window.setTimeout(() => {
        setShowGameOver(true);
      }, 850);

      timersRef.current.push(modalTimer);
    }
  }, [
    categoryId,
    deck.next,
    deck.right,
    onScoreUpdate,
    pendingGuessCorrect,
    phase,
    score,
    sessionBest,
    soundEnabled,
  ]);

  // Keyboard shortcuts during active play
  useEffect(() => {
    if (showGameOver) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        handleGuess('higher');
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        handleGuess('lower');
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onBackToMenu();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleGuess, onBackToMenu, showGameOver]);

  const currentRank = getRankForScore(score);
  const isSliding = phase === 'sliding';
  const showRightValue =
    phase === 'revealing' || phase === 'correct' || phase === 'wrong' || phase === 'sliding';

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-[#010A13] text-[#F0E6D2] select-none">
      {/* Floating Top HUD */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-center justify-between gap-2 p-3 sm:p-5">
        {/* Left HUD: Back + Category Pill */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              playClickSound(soundEnabled);
              onBackToMenu();
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#010A13]/75 px-3.5 py-2 text-xs font-bold tracking-wide text-[#F0E6D2] backdrop-blur-md transition hover:border-[#C89B3C]/65 hover:bg-[#091428]"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-[#C89B3C]" />
            <span className="hidden sm:inline">Categories</span>
          </button>

          <div className="hidden items-center gap-2 rounded-full border border-[#C89B3C]/35 bg-[#010A13]/75 px-3.5 py-2 backdrop-blur-md md:flex">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: category.accentFrom }}
            />
            <span className="text-xs font-bold uppercase tracking-[0.12em] text-[#F0E6D2]">
              {category.name}
            </span>
          </div>
        </div>

        {/* Right HUD: Sound + Best + Streak */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-[#010A13]/75 text-[#C89B3C] backdrop-blur-md transition hover:border-[#C89B3C]/65 hover:text-[#F0E6D2]"
          >
            {soundEnabled ? (
              <Volume2 className="h-4 w-4" />
            ) : (
              <VolumeX className="h-4 w-4 text-[#A09B8C]" />
            )}
          </button>

          <div className="flex items-center gap-1.5 rounded-full border border-white/15 bg-[#010A13]/75 px-3 py-1.5 backdrop-blur-md">
            <Trophy className="h-3.5 w-3.5 text-[#C89B3C]" />
            <span className="hidden text-[11px] font-semibold uppercase tracking-wider text-[#A09B8C] sm:inline">
              Best
            </span>
            <span className="tabular-nums font-[var(--font-mono)] text-sm font-bold text-[#F0E6D2]">
              {sessionBest}
            </span>
          </div>

          <div
            className={`flex items-center gap-2 rounded-full border px-3.5 py-1.5 backdrop-blur-md transition-all duration-300 ${
              score >= 3
                ? 'border-[#C89B3C]/70 bg-[#C89B3C]/20 shadow-[0_0_24px_rgba(200,155,60,0.3)]'
                : 'border-white/15 bg-[#010A13]/75'
            }`}
          >
            <Flame
              className={`h-4 w-4 transition-transform ${
                score >= 3 ? 'scale-110 text-[#F4C874]' : 'text-[#C89B3C]'
              }`}
            />
            <span className="tabular-nums font-[var(--font-mono)] text-base font-extrabold text-[#F0E6D2]">
              {score}
            </span>
            {score > 0 && (
              <span
                className="hidden rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider sm:inline"
                style={{
                  color: currentRank.color,
                  backgroundColor: currentRank.bg,
                }}
              >
                {currentRank.name}
              </span>
            )}
          </div>
        </div>
      </header>

      {/* 3-Panel Smooth Sliding Track */}
      <div
        className={`flex h-[150%] w-full flex-col md:h-full md:w-[150%] md:flex-row ${
          isSliding
            ? 'translate-y-[-33.333333%] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] md:translate-x-[-33.333333%] md:translate-y-0'
            : 'translate-x-0 translate-y-0 transition-none'
        }`}
      >
        {/* PANEL 0: LEFT / TOP (Known Item) */}
        <article
          key={deck.left.id}
          className="relative flex h-1/3 w-full shrink-0 flex-col items-center justify-center overflow-hidden border-b border-[#C89B3C]/25 px-6 text-center md:h-full md:w-1/3 md:border-r md:border-b-0 md:px-10"
        >
          <PanelBackdrop item={deck.left} />

          <div className="relative z-10 flex max-w-md flex-col items-center">
            {deck.left.badge && (
              <span className="mb-2.5 rounded-full border border-white/15 bg-[#010A13]/65 px-3 py-0.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#C8C3B8] backdrop-blur-sm">
                {deck.left.badge}
              </span>
            )}

            <h2 className="font-[var(--font-display)] text-2xl font-extrabold tracking-wide text-[#F0E6D2] drop-shadow-[0_4px_20px_rgba(0,0,0,0.9)] sm:text-4xl lg:text-5xl">
              {deck.left.title}
            </h2>
            <p className="mt-1 text-xs font-medium tracking-wide text-[#C8C3B8] drop-shadow sm:text-sm">
              {deck.left.subtitle}
            </p>

            <p className="mt-4 text-xs font-semibold uppercase tracking-[0.18em] text-[#A09B8C] sm:mt-6">
              {category.promptPrefix}
            </p>

            <div className="mt-1.5 font-[var(--font-mono)] text-3xl font-extrabold tracking-tight text-[#F4C874] drop-shadow-[0_4px_24px_rgba(200,155,60,0.45)] sm:text-5xl lg:text-6xl">
              {deck.left.displayValue}
            </div>

            {deck.left.revealNote && (
              <span className="mt-2.5 rounded-full border border-[#C89B3C]/35 bg-[#C89B3C]/12 px-3 py-1 text-xs font-semibold text-[#F0E6D2] backdrop-blur-sm">
                {deck.left.revealNote}
              </span>
            )}
          </div>
        </article>

        {/* PANEL 1: RIGHT / BOTTOM (Active Challenger) */}
        <article
          key={deck.right.id}
          className="relative flex h-1/3 w-full shrink-0 flex-col items-center justify-center overflow-hidden border-b border-[#C89B3C]/25 px-6 text-center md:h-full md:w-1/3 md:border-r md:border-b-0 md:px-10"
        >
          <PanelBackdrop item={deck.right} />

          <div className="relative z-10 flex w-full max-w-md flex-col items-center">
            {deck.right.badge && (
              <span className="mb-2.5 rounded-full border border-white/15 bg-[#010A13]/65 px-3 py-0.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#C8C3B8] backdrop-blur-sm">
                {deck.right.badge}
              </span>
            )}

            <h2 className="font-[var(--font-display)] text-2xl font-extrabold tracking-wide text-[#F0E6D2] drop-shadow-[0_4px_20px_rgba(0,0,0,0.9)] sm:text-4xl lg:text-5xl">
              {deck.right.title}
            </h2>
            <p className="mt-1 text-xs font-medium tracking-wide text-[#C8C3B8] drop-shadow sm:text-sm">
              {deck.right.subtitle}
            </p>

            <p className="mt-4 text-xs font-semibold uppercase tracking-[0.18em] text-[#A09B8C] sm:mt-6">
              {category.promptPrefix}
            </p>

            {!showRightValue ? (
              <div className="mt-3 flex w-full max-w-[270px] flex-col items-center gap-2.5 sm:mt-4 sm:max-w-[290px] sm:gap-3">
                <button
                  type="button"
                  onClick={() => handleGuess('higher')}
                  className="group relative flex w-full items-center justify-between rounded-xl border-2 border-[#C89B3C]/70 bg-[#010A13]/72 px-5 py-3 text-left backdrop-blur-md transition-all duration-200 hover:scale-[1.03] hover:border-emerald-400 hover:bg-emerald-500/20 hover:shadow-[0_0_30px_rgba(16,185,129,0.28)] active:scale-[0.98] sm:py-3.5"
                >
                  <div>
                    <span className="block text-base font-extrabold uppercase tracking-[0.14em] text-[#F0E6D2] group-hover:text-emerald-300 sm:text-lg">
                      {category.higherLabel}
                    </span>
                    <span className="block text-[11px] font-medium text-[#A09B8C] group-hover:text-emerald-200/80">
                      {category.higherSublabel}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <kbd className="hidden rounded border border-white/15 bg-white/5 px-1.5 py-0.5 font-[var(--font-mono)] text-[10px] text-[#A09B8C] sm:inline">
                      ↑
                    </kbd>
                    <ChevronUp className="h-6 w-6 text-[#C89B3C] transition-transform group-hover:-translate-y-0.5 group-hover:text-emerald-300" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleGuess('lower')}
                  className="group relative flex w-full items-center justify-between rounded-xl border-2 border-[#C89B3C]/70 bg-[#010A13]/72 px-5 py-3 text-left backdrop-blur-md transition-all duration-200 hover:scale-[1.03] hover:border-rose-400 hover:bg-rose-500/20 hover:shadow-[0_0_30px_rgba(244,63,94,0.28)] active:scale-[0.98] sm:py-3.5"
                >
                  <div>
                    <span className="block text-base font-extrabold uppercase tracking-[0.14em] text-[#F0E6D2] group-hover:text-rose-300 sm:text-lg">
                      {category.lowerLabel}
                    </span>
                    <span className="block text-[11px] font-medium text-[#A09B8C] group-hover:text-rose-200/80">
                      {category.lowerSublabel}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <kbd className="hidden rounded border border-white/15 bg-white/5 px-1.5 py-0.5 font-[var(--font-mono)] text-[10px] text-[#A09B8C] sm:inline">
                      ↓
                    </kbd>
                    <ChevronDown className="h-6 w-6 text-[#C89B3C] transition-transform group-hover:translate-y-0.5 group-hover:text-rose-300" />
                  </div>
                </button>

                <p className="mt-1 text-xs text-[#C8C3B8]/90">
                  than <span className="font-bold text-[#F0E6D2]">{deck.left.title}</span>
                </p>
              </div>
            ) : (
              <div className="mt-1.5 flex flex-col items-center">
                <div
                  className={`font-[var(--font-mono)] text-3xl font-extrabold tracking-tight transition-colors duration-300 sm:text-5xl lg:text-6xl ${
                    phase === 'correct'
                      ? 'text-emerald-400 drop-shadow-[0_4px_26px_rgba(16,185,129,0.55)]'
                      : phase === 'wrong'
                        ? 'text-rose-400 drop-shadow-[0_4px_26px_rgba(244,63,94,0.55)]'
                        : 'text-[#F4C874] drop-shadow-[0_4px_24px_rgba(200,155,60,0.45)]'
                  }`}
                >
                  {phase === 'revealing' ? (
                    <AnimatedValue
                      category={category}
                      targetValue={deck.right.value}
                      finalDisplay={deck.right.displayValue}
                      anchorValue={deck.left.value}
                      onComplete={handleRevealComplete}
                    />
                  ) : (
                    <span className="tabular-nums">{deck.right.displayValue}</span>
                  )}
                </div>

                {deck.right.revealNote && phase !== 'revealing' && (
                  <span className="animate-pop-in mt-2.5 rounded-full border border-[#C89B3C]/35 bg-[#C89B3C]/12 px-3 py-1 text-xs font-semibold text-[#F0E6D2] backdrop-blur-sm">
                    {deck.right.revealNote}
                  </span>
                )}
              </div>
            )}
          </div>
        </article>

        {/* PANEL 2: OFF-SCREEN NEXT CHALLENGER (Glides in during sliding phase) */}
        <article
          key={deck.next.id}
          aria-hidden={!isSliding}
          className="relative flex h-1/3 w-full shrink-0 flex-col items-center justify-center overflow-hidden px-6 text-center md:h-full md:w-1/3 md:px-10"
        >
          <PanelBackdrop item={deck.next} />

          <div className="relative z-10 flex w-full max-w-md flex-col items-center">
            {deck.next.badge && (
              <span className="mb-2.5 rounded-full border border-white/15 bg-[#010A13]/65 px-3 py-0.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#C8C3B8] backdrop-blur-sm">
                {deck.next.badge}
              </span>
            )}
            <h2 className="font-[var(--font-display)] text-2xl font-extrabold tracking-wide text-[#F0E6D2] drop-shadow-[0_4px_20px_rgba(0,0,0,0.9)] sm:text-4xl lg:text-5xl">
              {deck.next.title}
            </h2>
            <p className="mt-1 text-xs font-medium tracking-wide text-[#C8C3B8] drop-shadow sm:text-sm">
              {deck.next.subtitle}
            </p>
            <p className="mt-4 text-xs font-semibold uppercase tracking-[0.18em] text-[#A09B8C] sm:mt-6">
              {category.promptPrefix}
            </p>
            <div className="mt-4 h-[132px] w-full max-w-[290px]" />
          </div>
        </article>
      </div>

      {/* Center Floating VS / Result Medallion */}
      <div className="pointer-events-none fixed left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2">
        <div
          className={`flex h-16 w-16 items-center justify-center rounded-full border-2 shadow-[0_8px_36px_rgba(0,0,0,0.85)] transition-colors duration-300 sm:h-20 sm:w-20 ${
            phase === 'correct'
              ? 'animate-badge-correct border-emerald-300 bg-emerald-500 text-[#010A13]'
              : phase === 'wrong'
                ? 'animate-badge-wrong border-rose-300 bg-rose-600 text-white'
                : phase === 'revealing'
                  ? 'border-[#0AC8B9] bg-[#091428] text-[#0AC8B9] shadow-[0_0_28px_rgba(10,200,185,0.45)]'
                  : 'border-[#C89B3C] bg-[#091428] text-[#F0E6D2] shadow-[0_0_24px_rgba(200,155,60,0.3)]'
          }`}
        >
          {phase === 'correct' ? (
            <Check className="h-8 w-8 stroke-[3]" />
          ) : phase === 'wrong' ? (
            <X className="h-8 w-8 stroke-[3]" />
          ) : (
            <span className="font-[var(--font-display)] text-lg font-extrabold tracking-widest sm:text-xl">
              VS
            </span>
          )}
        </div>
      </div>

      {/* Game Over Modal */}
      {showGameOver && (
        <GameOverModal
          category={category}
          score={score}
          bestScore={sessionBest}
          isNewBest={isNewBest}
          leftItem={deck.left}
          rightItem={deck.right}
          history={history}
          onPlayAgain={handleRestart}
          onBackToMenu={onBackToMenu}
        />
      )}
    </div>
  );
}

function PanelBackdrop({ item }: { item: TriviaItem }) {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden bg-[#091428]">
      <SplashImage
        champId={item.champId}
        skinNum={item.skinNum}
        alt={item.title}
        className="animate-ken-burns h-full w-full object-cover object-[50%_25%] md:object-center"
      />
      {/* Rich atmospheric radial + vertical scrim for effortless readability */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#010A13]/92 via-[#010A13]/58 to-[#010A13]/72" />
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at center, rgba(1,10,19,0.22) 0%, rgba(1,10,19,0.72) 100%)',
        }}
      />
    </div>
  );
}
