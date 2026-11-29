import { useEffect } from 'react';
import { Award, LayoutGrid, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import { getChampionIconUrl } from '../lib/ddragon';
import { getRankForScore } from '../lib/ranks';
import type { CategoryMeta, RunHistoryEntry, TriviaItem } from '../types/game';

interface GameOverModalProps {
  category: CategoryMeta;
  score: number;
  bestScore: number;
  isNewBest: boolean;
  leftItem: TriviaItem;
  rightItem: TriviaItem;
  history: RunHistoryEntry[];
  onPlayAgain: () => void;
  onBackToMenu: () => void;
}

export function GameOverModal({
  category,
  score,
  bestScore,
  isNewBest,
  leftItem,
  rightItem,
  history,
  onPlayAgain,
  onBackToMenu,
}: GameOverModalProps) {
  const rank = getRankForScore(score);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onPlayAgain();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onBackToMenu();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onPlayAgain, onBackToMenu]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#010A13]/82 p-4 backdrop-blur-md">
      <div className="animate-pop-in relative w-full max-w-lg overflow-hidden rounded-2xl border border-[#C89B3C]/45 bg-gradient-to-b from-[#0D1B32] via-[#091428] to-[#050C18] p-6 shadow-[0_24px_80px_rgba(0,0,0,0.85),0_0_40px_rgba(200,155,60,0.16)] sm:p-7">
        {/* Top Accent Line */}
        <div
          className="absolute inset-x-0 top-0 h-1"
          style={{
            background: `linear-gradient(90deg, ${category.accentFrom}, ${category.accentTo})`,
          }}
        />

        {/* Header & Score */}
        <div className="text-center">
          {isNewBest && score > 0 ? (
            <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-[#C89B3C]/60 bg-[#C89B3C]/15 px-3.5 py-1 text-xs font-bold uppercase tracking-[0.16em] text-[#F4C874]">
              <Sparkles className="h-3.5 w-3.5" />
              New Personal Best!
            </div>
          ) : (
            <p className="mb-1 text-xs font-bold uppercase tracking-[0.18em] text-[#A09B8C]">
              Defeat · {category.name}
            </p>
          )}

          <div className="mt-1 flex items-baseline justify-center gap-2">
            <span className="tabular-nums font-[var(--font-display)] text-6xl font-extrabold text-[#F0E6D2]">
              {score}
            </span>
            <span className="text-sm font-semibold uppercase tracking-widest text-[#A09B8C]">
              Streak
            </span>
          </div>

          {/* Rank Badge + Best Score */}
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2.5">
            <span
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold uppercase tracking-wider"
              style={{
                color: rank.color,
                borderColor: rank.border,
                backgroundColor: rank.bg,
                boxShadow: `0 0 18px ${rank.glow}`,
              }}
            >
              <Award className="h-3.5 w-3.5" />
              {rank.name}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-[#C8C3B8]">
              <Trophy className="h-3.5 w-3.5 text-[#C89B3C]" />
              Best: <strong className="tabular-nums text-[#F0E6D2]">{bestScore}</strong>
            </span>
          </div>
        </div>

        {/* Final Matchup Recap */}
        <div className="mt-5 rounded-xl border border-white/10 bg-[#010A13]/65 p-3.5">
          <p className="mb-2.5 text-center text-[11px] font-semibold uppercase tracking-[0.14em] text-[#A09B8C]">
            Final Matchup · {category.statLabel}
          </p>
          <div className="grid grid-cols-2 gap-3">
            {[leftItem, rightItem].map((item, idx) => (
              <div
                key={item.id}
                className={`flex items-center gap-2.5 rounded-lg border p-2.5 ${
                  idx === 1
                    ? 'border-red-500/35 bg-red-500/[0.06]'
                    : 'border-white/10 bg-white/[0.03]'
                }`}
              >
                <img
                  src={getChampionIconUrl(item.champId)}
                  alt={item.title}
                  className="h-10 w-10 shrink-0 rounded-lg border border-[#C89B3C]/40 object-cover"
                />
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-[#F0E6D2]">{item.title}</p>
                  <p className="tabular-nums font-[var(--font-mono)] text-sm font-bold text-[#C89B3C]">
                    {item.displayValue}
                  </p>
                  {item.revealNote && (
                    <p className="truncate text-[10px] text-[#A09B8C]">{item.revealNote}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Streak History Strip */}
        {history.length > 0 && (
          <div className="mt-4">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#A09B8C]">
              Run History ({history.length} cleared)
            </p>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {history.map((entry, idx) => (
                <div
                  key={`${entry.item.id}-${idx}`}
                  title={`${entry.item.title} — ${entry.item.displayValue}`}
                  className="relative shrink-0"
                >
                  <img
                    src={getChampionIconUrl(entry.item.champId)}
                    alt={entry.item.title}
                    className="h-8 w-8 rounded-md border border-emerald-400/50 object-cover"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={onPlayAgain}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-[#C89B3C] bg-gradient-to-r from-[#C89B3C] to-[#A67C2E] px-5 py-3 text-sm font-extrabold uppercase tracking-wider text-[#010A13] shadow-[0_0_24px_rgba(200,155,60,0.3)] transition hover:brightness-110 active:scale-[0.99]"
          >
            <RotateCcw className="h-4 w-4" />
            Play Again
          </button>
          <button
            type="button"
            onClick={onBackToMenu}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-5 py-3 text-sm font-bold uppercase tracking-wider text-[#F0E6D2] transition hover:border-[#C89B3C]/50 hover:bg-white/10 active:scale-[0.99]"
          >
            <LayoutGrid className="h-4 w-4" />
            Categories
          </button>
        </div>
        <p className="mt-3 text-center text-[11px] text-[#7E7A6E]">
          Press <kbd className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 font-[var(--font-mono)] text-[10px]">Enter</kbd> to play again ·{' '}
          <kbd className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 font-[var(--font-mono)] text-[10px]">Esc</kbd> for categories
        </p>
      </div>
    </div>
  );
}
