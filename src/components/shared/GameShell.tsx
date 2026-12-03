import type { ReactNode } from 'react';
import { ArrowLeft, Flame, Share2, Trophy, Volume2, VolumeX } from 'lucide-react';

interface GameShellProps {
  title: string;
  subtitle?: string;
  accentColor?: string;
  streak?: number;
  best?: number;
  scoreLabel?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onBackToMenu: () => void;
  centerSlot?: ReactNode;
  rightSlot?: ReactNode;
  onShareSeed?: () => void;
  seedCopied?: boolean;
  children: ReactNode;
}

export function GameShell({
  title,
  subtitle,
  accentColor = '#C89B3C',
  streak,
  best,
  scoreLabel = 'Streak',
  soundEnabled,
  onToggleSound,
  onBackToMenu,
  centerSlot,
  rightSlot,
  onShareSeed,
  seedCopied,
  children,
}: GameShellProps) {
  return (
    <div
      className="relative flex min-h-dvh w-full flex-col bg-[#010A13] text-[#F0E6D2]"
      style={{
        backgroundImage: `radial-gradient(ellipse 80% 42% at 50% 0%, ${accentColor}1A 0%, transparent 70%), radial-gradient(ellipse 50% 45% at 100% 100%, rgba(10, 200, 185, 0.08) 0%, transparent 70%)`,
      }}
    >
      <header className="sticky top-0 z-30 border-b border-[#C89B3C]/20 bg-[#010A13]/88 px-3 py-2.5 backdrop-blur-md sm:px-6 sm:py-3">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onBackToMenu}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/15 bg-[#091428]/90 px-3 text-xs font-semibold text-[#F0E6D2] transition hover:border-[#C89B3C]/60 hover:bg-[#091428]"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-[#C89B3C]" />
              <span className="hidden sm:inline">Hub</span>
            </button>
            <div>
              <h1 className="font-[var(--font-display)] text-sm font-extrabold tracking-[0.08em] text-[#F0E6D2] sm:text-base">
                {title}
              </h1>
              {subtitle && (
                <p className="text-[11px] text-[#A09B8C]">{subtitle}</p>
              )}
            </div>
          </div>

          {centerSlot && (
            <div className="order-3 flex w-full justify-center md:order-2 md:w-auto">
              {centerSlot}
            </div>
          )}

          <div className="order-2 flex items-center gap-2 md:order-3">
            {rightSlot}
            {typeof streak === 'number' && (
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#0AC8B9]/40 bg-[#091428]/90 px-3 py-1">
                <Flame className="h-3.5 w-3.5 text-[#0AC8B9]" />
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#A09B8C]">
                  {scoreLabel}
                </span>
                <span className="tabular-nums font-[var(--font-mono)] text-sm font-bold text-[#F0E6D2]">
                  {streak}
                </span>
              </div>
            )}
            {typeof best === 'number' && (
              <div className="hidden items-center gap-1.5 rounded-full border border-[#C89B3C]/35 bg-[#091428]/90 px-3 py-1 sm:inline-flex">
                <Trophy className="h-3.5 w-3.5 text-[#C89B3C]" />
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#A09B8C]">
                  Best
                </span>
                <span className="tabular-nums font-[var(--font-mono)] text-sm font-bold text-[#F0E6D2]">
                  {best}
                </span>
              </div>
            )}
            {onShareSeed && (
              <button
                type="button"
                onClick={onShareSeed}
                title="Copy challenge link"
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#C89B3C]/35 bg-[#091428]/90 px-3 text-xs font-semibold text-[#C89B3C] transition hover:border-[#C89B3C]/70 hover:text-[#F0E6D2]"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{seedCopied ? 'Copied!' : 'Challenge'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onToggleSound}
              aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[#C89B3C]/30 bg-[#091428]/90 text-[#C89B3C] transition hover:border-[#C89B3C]/70 hover:text-[#F0E6D2]"
            >
              {soundEnabled ? (
                <Volume2 className="h-4 w-4" />
              ) : (
                <VolumeX className="h-4 w-4 text-[#A09B8C]" />
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-3 py-4 sm:px-6 sm:py-6">
        {children}
      </main>
    </div>
  );
}
