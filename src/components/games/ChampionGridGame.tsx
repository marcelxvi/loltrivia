import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Check, Copy, Flag, HelpCircle, RotateCcw, Sparkles } from 'lucide-react';
import { CHAMPIONS, getChampionById } from '../../lib/datasets';
import { getChampionIconUrl } from '../../lib/ddragon';
import {
  evaluateGridGuess,
  formatGridShareText,
  getReleaseYear,
  pickDailyGridTarget,
  type CellMatch,
  type GridGuessEvaluation,
} from '../../lib/games/grid';
import { createRng, generateShortSeed, getTodayDateKey, pickSeeded } from '../../lib/rng';
import { playClickSound, playCorrectSound, playWrongSound } from '../../lib/sound';
import { loadDailyGridState, saveDailyGridState } from '../../lib/storage';
import type { ChampionRecord } from '../../types/game';
import { ChampionPicker } from '../shared/ChampionPicker';
import { GameShell } from '../shared/GameShell';

interface ChampionGridGameProps {
  bestScore: number;
  seed?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onScoreUpdate: (score: number) => void;
  onBackToMenu: () => void;
}

type GridMode = 'daily' | 'endless';

function cellClass(match: CellMatch): string {
  if (match === 'exact') return 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200';
  if (match === 'partial') return 'border-amber-400/60 bg-amber-500/20 text-amber-200';
  return 'border-red-500/40 bg-red-500/15 text-red-200';
}

export function ChampionGridGame({
  bestScore,
  seed,
  soundEnabled,
  onToggleSound,
  onScoreUpdate,
  onBackToMenu,
}: ChampionGridGameProps) {
  const dateKey = useMemo(() => getTodayDateKey(), []);
  const [mode, setMode] = useState<GridMode>(() => (seed ? 'endless' : 'daily'));
  const [endlessStreak, setEndlessStreak] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [copiedGrid, setCopiedGrid] = useState(false);

  const [dailyState, setDailyState] = useState(() => {
    const saved = loadDailyGridState(dateKey);
    const target = pickDailyGridTarget(CHAMPIONS, dateKey);
    if (saved && saved.targetChampId === target.id) {
      return saved;
    }
    return { dateKey, targetChampId: target.id, guessIds: [], solved: false };
  });

  const [endlessTarget, setEndlessTarget] = useState<ChampionRecord>(() => {
    const rng = createRng(`grid:${seed || generateShortSeed()}`);
    return pickSeeded(CHAMPIONS, rng);
  });
  const [endlessGuessIds, setEndlessGuessIds] = useState<string[]>([]);
  const [endlessSolved, setEndlessSolved] = useState(false);
  const [endlessGaveUp, setEndlessGaveUp] = useState(false);

  const target =
    mode === 'daily'
      ? getChampionById(dailyState.targetChampId) ?? CHAMPIONS[0]
      : endlessTarget;

  const guessIds = mode === 'daily' ? dailyState.guessIds : endlessGuessIds;
  const solved = mode === 'daily' ? dailyState.solved : endlessSolved || endlessGaveUp;

  const evaluations: GridGuessEvaluation[] = useMemo(() => {
    return guessIds
      .map((id) => getChampionById(id))
      .filter((c): c is ChampionRecord => Boolean(c))
      .map((guess) => evaluateGridGuess(guess, target));
  }, [guessIds, target]);

  const disabledIds = useMemo(() => new Set(guessIds), [guessIds]);

  const handleGuess = (champ: ChampionRecord) => {
    if (solved || disabledIds.has(champ.id)) return;
    const isWin = champ.id === target.id;
    const nextIds = [champ.id, ...guessIds];

    if (mode === 'daily') {
      const updated = {
        dateKey,
        targetChampId: target.id,
        guessIds: nextIds,
        solved: isWin,
      };
      setDailyState(updated);
      saveDailyGridState(updated);
      if (isWin) {
        onScoreUpdate(Math.max(1, 10 - nextIds.length));
        playCorrectSound(3, soundEnabled);
      } else {
        playWrongSound(soundEnabled);
      }
    } else {
      setEndlessGuessIds(nextIds);
      if (isWin) {
        setEndlessSolved(true);
        const nextStreak = endlessStreak + 1;
        setEndlessStreak(nextStreak);
        onScoreUpdate(nextStreak);
        playCorrectSound(nextStreak, soundEnabled);
      } else {
        playWrongSound(soundEnabled);
      }
    }
  };

  const handleNextEndless = () => {
    playClickSound(soundEnabled);
    if (endlessGaveUp) setEndlessStreak(0);
    const nextTarget = CHAMPIONS[Math.floor(Math.random() * CHAMPIONS.length)];
    setEndlessTarget(nextTarget);
    setEndlessGuessIds([]);
    setEndlessSolved(false);
    setEndlessGaveUp(false);
    setShowHint(false);
  };

  const handleGiveUpEndless = () => {
    if (mode !== 'endless' || solved) return;
    playWrongSound(soundEnabled);
    setEndlessGaveUp(true);
  };

  const handleCopyShare = () => {
    const text = formatGridShareText([...evaluations].reverse(), dateKey);
    void navigator.clipboard?.writeText(text);
    setCopiedGrid(true);
    window.setTimeout(() => setCopiedGrid(false), 1800);
  };

  return (
    <GameShell
      title="Champion Grid (LoLdle)"
      subtitle={mode === 'daily' ? `Daily Challenge · ${dateKey} (UTC)` : 'Endless Deduction'}
      accentColor="#10B981"
      streak={mode === 'endless' ? endlessStreak : undefined}
      best={Math.max(bestScore, endlessStreak)}
      soundEnabled={soundEnabled}
      onToggleSound={onToggleSound}
      onBackToMenu={onBackToMenu}
      centerSlot={
        <div className="inline-flex rounded-full border border-white/15 bg-[#091428] p-0.5 text-xs">
          {(['daily', 'endless'] as GridMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                playClickSound(soundEnabled);
                setMode(m);
                setShowHint(false);
              }}
              className={`rounded-full px-3.5 py-1 font-semibold capitalize transition ${
                mode === m
                  ? 'bg-[#10B981] text-[#010A13]'
                  : 'text-[#A09B8C] hover:text-[#F0E6D2]'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      }
    >
      <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-5 py-2">
        <div className="rounded-2xl border border-[#C89B3C]/30 bg-[#091428]/85 p-5 shadow-[0_18px_50px_rgba(0,0,0,0.55)]">
          {!solved ? (
            <div className="space-y-3">
              <ChampionPicker
                onSelect={handleGuess}
                disabledIds={disabledIds}
                autoFocus
                placeholder="Type any champion to deduce their traits..."
              />
              {(guessIds.length >= 7 || (mode === 'endless' && guessIds.length >= 3)) && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  {guessIds.length >= 7 ? (
                    <button
                      type="button"
                      onClick={() => setShowHint((h) => !h)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#C89B3C]/40 bg-[#C89B3C]/10 px-3 py-1 text-xs font-semibold text-[#C89B3C] hover:bg-[#C89B3C]/20"
                    >
                      <HelpCircle className="h-3.5 w-3.5" />
                      {showHint ? `Title Hint: "${target.title}"` : 'Show Title Hint'}
                    </button>
                  ) : (
                    <span className="text-xs text-[#A09B8C]">
                      Guesses: <strong className="text-[#F0E6D2]">{guessIds.length}</strong> · Title hint at 7
                    </span>
                  )}
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[#A09B8C]">
                      Guesses: <strong className="text-[#F0E6D2]">{guessIds.length}</strong>
                    </span>
                    {mode === 'endless' && guessIds.length >= 3 && (
                      <button
                        type="button"
                        onClick={handleGiveUpEndless}
                        className="inline-flex items-center gap-1 rounded-full border border-red-500/35 bg-red-500/10 px-3 py-1 text-xs font-semibold text-red-200 hover:bg-red-500/20"
                      >
                        <Flag className="h-3 w-3" /> Give Up
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
              <div className="flex items-center gap-3.5">
                <img
                  src={getChampionIconUrl(target.id)}
                  alt={target.name}
                  className="h-14 w-14 rounded-xl border-2 border-emerald-400 object-cover"
                />
                <div>
                  <p
                    className={`inline-flex items-center gap-1 text-xs font-bold uppercase tracking-widest ${
                      endlessGaveUp ? 'text-red-400' : 'text-emerald-400'
                    }`}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {endlessGaveUp
                      ? `Revealed after ${guessIds.length} guesses`
                      : `Solved in ${guessIds.length} ${guessIds.length === 1 ? 'guess' : 'guesses'}!`}
                  </p>
                  <h2 className="font-[var(--font-display)] text-2xl font-bold text-[#F0E6D2]">
                    {target.name}
                  </h2>
                  <p className="text-xs text-[#A09B8C] capitalize">{target.title}</p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {mode === 'daily' ? (
                  <button
                    type="button"
                    onClick={handleCopyShare}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#10B981] to-[#059669] px-5 py-2.5 text-sm font-extrabold uppercase tracking-wider text-[#010A13] transition hover:brightness-110"
                  >
                    {copiedGrid ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    {copiedGrid ? 'Copied Grid!' : 'Share Result'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleNextEndless}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#C89B3C] to-[#A67C2E] px-5 py-2.5 text-sm font-extrabold uppercase tracking-wider text-[#010A13] transition hover:brightness-110"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Next Champion
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Grid Table */}
        {evaluations.length > 0 && (
          <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#091428]/70 p-3">
            <div className="min-w-[640px] space-y-2">
              <div className="grid grid-cols-6 gap-2 px-1 text-center text-[11px] font-bold uppercase tracking-wider text-[#A09B8C]">
                <span>Champion</span>
                <span>Role(s)</span>
                <span>Resource</span>
                <span>Range</span>
                <span>Region</span>
                <span>Release</span>
              </div>

              {evaluations.map((ev) => (
                <div
                  key={ev.guess.id}
                  className="animate-pop-in grid grid-cols-6 gap-2 text-center text-xs font-bold"
                >
                  <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#010A13]/80 p-2 text-left">
                    <img
                      src={getChampionIconUrl(ev.guess.id)}
                      alt={ev.guess.name}
                      className="h-8 w-8 shrink-0 rounded-md border border-[#C89B3C]/40 object-cover"
                    />
                    <span className="truncate text-[#F0E6D2]">{ev.guess.name}</span>
                  </div>
                  <div
                    className={`flex items-center justify-center rounded-xl border p-2 ${cellClass(
                      ev.positionsMatch
                    )}`}
                  >
                    {ev.guess.positions.join(', ')}
                  </div>
                  <div
                    className={`flex items-center justify-center rounded-xl border p-2 ${cellClass(
                      ev.resourceMatch
                    )}`}
                  >
                    {ev.guess.resource}
                  </div>
                  <div
                    className={`flex items-center justify-center rounded-xl border p-2 ${cellClass(
                      ev.rangeMatch
                    )}`}
                  >
                    {ev.guess.rangeType}
                  </div>
                  <div
                    className={`flex items-center justify-center rounded-xl border p-2 ${cellClass(
                      ev.regionMatch
                    )}`}
                  >
                    {ev.guess.region}
                  </div>
                  <div
                    className={`flex items-center justify-center gap-1 rounded-xl border p-2 font-[var(--font-mono)] ${
                      ev.yearDirection === 'exact'
                        ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                        : 'border-red-500/40 bg-red-500/15 text-red-200'
                    }`}
                  >
                    <span>{getReleaseYear(ev.guess)}</span>
                    {ev.yearDirection === 'newer' && <ArrowUp className="h-3.5 w-3.5" />}
                    {ev.yearDirection === 'older' && <ArrowDown className="h-3.5 w-3.5" />}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </GameShell>
  );
}
