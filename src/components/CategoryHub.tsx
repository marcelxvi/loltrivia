import {
  Calendar,
  Coins,
  Flame,
  ShieldBan,
  Shuffle,
  Sparkles,
  TrendingUp,
  Trophy,
  Volume2,
  VolumeX,
  ArrowUpRight,
} from 'lucide-react';
import { CATEGORIES } from '../lib/categories';
import { DDRAGON_VERSION, DRAGONTAIL_TARBALL_URL } from '../lib/ddragon';
import { getRankForScore } from '../lib/ranks';
import type { HighScoreMap } from '../lib/storage';
import type { CategoryId } from '../types/game';
import { SplashImage } from './SplashImage';

interface CategoryHubProps {
  highScores: HighScoreMap;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onSelectCategory: (id: CategoryId) => void;
}

const CATEGORY_ICONS: Record<CategoryId, typeof Calendar> = {
  'champ-release': Calendar,
  'skin-release': Sparkles,
  'skin-cost': Coins,
  winrate: TrendingUp,
  banrate: ShieldBan,
};

export function CategoryHub({
  highScores,
  soundEnabled,
  onToggleSound,
  onSelectCategory,
}: CategoryHubProps) {
  const totalHighScore = CATEGORIES.reduce(
    (sum, cat) => sum + (highScores[cat.id] ?? 0),
    0
  );

  const handleRandom = () => {
    const randomCat = CATEGORIES[Math.floor(Math.random() * CATEGORIES.length)];
    onSelectCategory(randomCat.id);
  };

  return (
    <div className="relative min-h-dvh w-full overflow-x-hidden bg-[#010A13] text-[#F0E6D2]">
      {/* Subtle atmospheric ambient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div className="absolute -top-48 left-1/2 h-[540px] w-[960px] -translate-x-1/2 rounded-full bg-[#0AC8B9]/[0.07] blur-[140px]" />
        <div className="absolute bottom-[-220px] right-[-120px] h-[520px] w-[520px] rounded-full bg-[#C89B3C]/[0.07] blur-[150px]" />
        <div
          className="absolute inset-0 opacity-[0.035]"
          style={{
            backgroundImage:
              'radial-gradient(circle at 1px 1px, #F0E6D2 1px, transparent 0)',
            backgroundSize: '36px 36px',
          }}
        />
      </div>

      <div className="relative z-10 mx-auto flex min-h-dvh max-w-6xl flex-col px-4 py-6 sm:px-6 lg:px-8">
        {/* Top Bar */}
        <header className="flex items-center justify-between gap-4 border-b border-[#C89B3C]/20 pb-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#C89B3C]/50 bg-gradient-to-br from-[#091428] to-[#010A13] shadow-[0_0_24px_rgba(200,155,60,0.2)]">
              <div className="h-4 w-4 rotate-45 border-2 border-[#C89B3C] bg-[#0AC8B9]/40" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-[var(--font-display)] text-xl font-extrabold tracking-[0.14em] text-[#F0E6D2]">
                  LOLTRIVIA
                </span>
                <span className="rounded-full border border-[#0AC8B9]/35 bg-[#0AC8B9]/10 px-2 py-0.5 font-[var(--font-mono)] text-[11px] font-semibold text-[#0AC8B9]">
                  Patch {DDRAGON_VERSION}
                </span>
              </div>
              <p className="text-xs text-[#A09B8C]">
                Higher vs. Lower · League of Legends Edition
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div
              className="hidden items-center gap-2 rounded-full border border-[#C89B3C]/30 bg-[#091428]/80 px-3.5 py-1.5 sm:flex"
              title="Combined best streak across all 5 categories"
            >
              <Trophy className="h-3.5 w-3.5 text-[#C89B3C]" />
              <span className="text-xs font-medium text-[#A09B8C]">Total Best</span>
              <span className="tabular-nums font-[var(--font-mono)] text-sm font-bold text-[#F0E6D2]">
                {totalHighScore}
              </span>
            </div>

            <button
              type="button"
              onClick={onToggleSound}
              aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[#C89B3C]/30 bg-[#091428]/80 text-[#C89B3C] transition hover:border-[#C89B3C]/70 hover:bg-[#091428] hover:text-[#F0E6D2]"
            >
              {soundEnabled ? (
                <Volume2 className="h-4 w-4" />
              ) : (
                <VolumeX className="h-4 w-4 text-[#A09B8C]" />
              )}
            </button>
          </div>
        </header>

        {/* Hero Section */}
        <section className="py-8 text-center sm:py-10">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#C89B3C]/35 bg-[#C89B3C]/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-[#C89B3C]">
            <Flame className="h-3.5 w-3.5" />
            Classic Higher vs. Lower
          </div>
          <h1 className="mx-auto max-w-3xl font-[var(--font-display)] text-3xl font-extrabold tracking-wide text-[#F0E6D2] sm:text-5xl">
            How Well Do You Know{' '}
            <span className="bg-gradient-to-r from-[#C89B3C] via-[#F0E6D2] to-[#C89B3C] bg-clip-text text-transparent">
              The Rift?
            </span>
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-[#A09B8C] sm:text-base">
            Pick a category below and build your longest streak comparing official League of
            Legends champions, skins, pricing, and Solo Queue history.
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleRandom}
              className="group inline-flex items-center gap-2.5 rounded-full border border-[#C89B3C]/70 bg-gradient-to-r from-[#C89B3C] to-[#A67C2E] px-6 py-2.5 text-sm font-bold tracking-wide text-[#010A13] shadow-[0_0_28px_rgba(200,155,60,0.3)] transition hover:scale-[1.02] hover:brightness-110 active:scale-[0.99]"
            >
              <Shuffle className="h-4 w-4 transition-transform duration-300 group-hover:rotate-180" />
              Play Random Category
            </button>
            <span className="text-xs text-[#A09B8C]">
              Tip: Use <kbd className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 font-[var(--font-mono)] text-[11px] text-[#F0E6D2]">↑</kbd> /{' '}
              <kbd className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 font-[var(--font-mono)] text-[11px] text-[#F0E6D2]">↓</kbd> arrow keys in-game
            </span>
          </div>
        </section>

        {/* 5 Category Cards Grid (3 top + 2 wider spotlight bottom on lg) */}
        <main className="grid flex-1 grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6">
          {CATEGORIES.map((category, idx) => {
            const Icon = CATEGORY_ICONS[category.id];
            const best = highScores[category.id] ?? 0;
            const rank = getRankForScore(best);
            const colSpan =
              idx < 3
                ? 'lg:col-span-2'
                : idx === 4
                  ? 'sm:col-span-2 lg:col-span-3'
                  : 'lg:col-span-3';

            return (
              <button
                key={category.id}
                type="button"
                onClick={() => onSelectCategory(category.id)}
                className={`group relative flex min-h-[245px] flex-col justify-between overflow-hidden rounded-2xl border border-[#C89B3C]/25 bg-[#091428] p-5 text-left transition-all duration-300 hover:-translate-y-1 hover:border-[#C89B3C]/70 hover:shadow-[0_18px_48px_rgba(0,0,0,0.65),0_0_32px_rgba(200,155,60,0.18)] focus-visible:outline-2 focus-visible:outline-[#0AC8B9] sm:min-h-[260px] ${colSpan}`}
              >
                {/* Official DDragon Splash Art Background */}
                <div className="pointer-events-none absolute inset-0">
                  <SplashImage
                    champId={category.heroChampId}
                    skinNum={category.heroSkinNum}
                    alt={category.name}
                    className="h-full w-full object-cover object-[50%_25%] transition-transform duration-700 ease-out group-hover:scale-108"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#010A13] via-[#010A13]/72 to-[#010A13]/25 transition-opacity duration-300 group-hover:via-[#010A13]/62" />
                  <div
                    className="absolute inset-x-0 bottom-0 h-1 opacity-75 transition-opacity duration-300 group-hover:opacity-100"
                    style={{
                      background: `linear-gradient(90deg, ${category.accentFrom}, ${category.accentTo})`,
                    }}
                  />
                </div>

                {/* Top Badges */}
                <div className="relative z-10 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#010A13]/75 px-3 py-1 text-xs font-semibold text-[#F0E6D2] backdrop-blur-md">
                    <Icon
                      className="h-3.5 w-3.5"
                      style={{ color: category.accentFrom }}
                    />
                    {category.badgeText}
                  </span>

                  {best > 0 ? (
                    <span
                      className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold backdrop-blur-md"
                      style={{
                        color: rank.color,
                        borderColor: rank.border,
                        backgroundColor: 'rgba(1, 10, 19, 0.78)',
                      }}
                    >
                      <Trophy className="h-3 w-3" />
                      <span className="tabular-nums">{best}</span>
                      <span className="hidden text-[10px] uppercase tracking-wider opacity-85 sm:inline">
                        · {rank.name}
                      </span>
                    </span>
                  ) : (
                    <span className="rounded-full border border-white/10 bg-[#010A13]/65 px-2.5 py-1 text-[11px] font-medium text-[#A09B8C] backdrop-blur-md">
                      Unranked
                    </span>
                  )}
                </div>

                {/* Bottom Title & CTA */}
                <div className="relative z-10 mt-auto pt-12">
                  <p
                    className="text-[11px] font-bold uppercase tracking-[0.16em]"
                    style={{ color: category.accentFrom }}
                  >
                    {category.tagline}
                  </p>
                  <h2 className="mt-1 font-[var(--font-display)] text-xl font-bold tracking-wide text-[#F0E6D2] sm:text-2xl">
                    {category.name}
                  </h2>
                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#C8C3B8] sm:text-sm">
                    {category.description}
                  </p>

                  <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
                    <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#C89B3C] transition group-hover:text-[#F0E6D2]">
                      Start Streak
                    </span>
                    <span className="flex h-7 w-7 items-center justify-center rounded-full border border-[#C89B3C]/40 bg-[#C89B3C]/15 text-[#F0E6D2] transition-all duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:border-[#C89B3C] group-hover:bg-[#C89B3C] group-hover:text-[#010A13]">
                      <ArrowUpRight className="h-4 w-4" />
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </main>

        {/* Footer */}
        <footer className="mt-8 flex flex-col items-center justify-between gap-2 border-t border-white/10 pt-5 text-center text-[11px] text-[#7E7A6E] sm:flex-row sm:text-left">
          <p>
            Official champion &amp; skin artwork powered by Riot Games{' '}
            <a
              href={DRAGONTAIL_TARBALL_URL}
              target="_blank"
              rel="noreferrer"
              className="text-[#C89B3C]/85 underline decoration-[#C89B3C]/35 underline-offset-2 transition hover:text-[#F0E6D2]"
            >
              Data Dragon {DDRAGON_VERSION}
            </a>
            .
          </p>
          <p>
            LoLTrivia isn&apos;t endorsed by Riot Games and doesn&apos;t reflect the views or
            opinions of Riot Games.
          </p>
        </footer>
      </div>
    </div>
  );
}
