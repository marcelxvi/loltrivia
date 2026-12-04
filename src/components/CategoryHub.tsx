import { useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Calendar,
  Coins,
  Compass,
  Eye,
  Flame,
  Gamepad2,
  Grid3X3,
  Palette,
  Radio,
  ShieldAlert,
  ShieldBan,
  Shuffle,
  Sparkles,
  Swords,
  TrendingUp,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import { AudioControls } from './shared/AudioControls';
import { DISCORD_INVITE_URL, DiscordIcon } from './shared/DiscordIcon';
import { CATEGORIES, prefetchSkinsData } from '../lib/categories';
import { prefetchGameDatasets } from '../lib/datasets';
import { DDRAGON_VERSION, DRAGONTAIL_TARBALL_URL } from '../lib/ddragon';
import { KNOWLEDGE_GAMES, PARTY_GAMES } from '../lib/hubCatalog';
import { getRankForScore } from '../lib/ranks';
import { APP_VERSION } from '../lib/version';
import type { HighScoreMap, MiniScoreMap } from '../lib/storage';
import type {
  CategoryId,
  KnowledgeGameId,
  PartyGameId,
} from '../types/game';
import { SplashImage } from './SplashImage';

interface CategoryHubProps {
  highScores: HighScoreMap;
  miniScores: MiniScoreMap;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onSelectCategory: (id: CategoryId) => void;
  onSelectKnowledgeGame: (id: KnowledgeGameId) => void;
  onOpenParty: (roomCode?: string) => void;
  onLaunchLocalParty: (id: 'imposter' | 'wavelength') => void;
  onOpenPrivacy: () => void;
}

type HubFilter = 'all' | 'higher-lower' | 'knowledge' | 'party';

const CATEGORY_ICONS: Record<CategoryId, typeof Calendar> = {
  'champ-release': Calendar,
  'skin-release': Sparkles,
  'skin-cost': Coins,
  winrate: TrendingUp,
  banrate: ShieldBan,
};

const KNOWLEDGE_ICONS: Record<KnowledgeGameId, typeof Sparkles> = {
  ability: Sparkles,
  zoom: Eye,
  grid: Grid3X3,
  shopkeeper: Coins,
  'imposter-kit': ShieldAlert,
  'stat-duel': Swords,
  'lore-quote': BookOpen,
};

const PARTY_ICONS: Record<PartyGameId, typeof Users> = {
  imposter: ShieldAlert,
  wavelength: Radio,
  'speed-buzzer': Zap,
  'rift-sketch': Palette,
};

export function CategoryHub({
  highScores,
  miniScores,
  soundEnabled,
  onToggleSound,
  onSelectCategory,
  onSelectKnowledgeGame,
  onOpenParty,
  onLaunchLocalParty,
  onOpenPrivacy,
}: CategoryHubProps) {
  const [filter, setFilter] = useState<HubFilter>('all');
  const [quickCode, setQuickCode] = useState('');

  const totalHighScore = CATEGORIES.reduce(
    (sum, cat) => sum + (highScores[cat.id] ?? 0),
    0
  );

  const handleRandom = () => {
    const roll = Math.random();
    if (roll < 0.42) {
      const randomCat = CATEGORIES[Math.floor(Math.random() * CATEGORIES.length)];
      onSelectCategory(randomCat.id);
    } else {
      const randomGame =
        KNOWLEDGE_GAMES[Math.floor(Math.random() * KNOWLEDGE_GAMES.length)];
      onSelectKnowledgeGame(randomGame.id);
    }
  };

  const handleQuickJoin = (e: React.FormEvent) => {
    e.preventDefault();
    const code = quickCode.trim().toUpperCase();
    onOpenParty(code || undefined);
  };

  const showHigherLower = filter === 'all' || filter === 'higher-lower';
  const showKnowledge = filter === 'all' || filter === 'knowledge';
  const showParty = filter === 'all' || filter === 'party';

  return (
    <div
      className="relative min-h-dvh w-full overflow-x-hidden bg-[#010A13] text-[#F0E6D2]"
      style={{
        backgroundImage:
          'radial-gradient(ellipse 80% 45% at 50% 0%, rgba(10, 200, 185, 0.09) 0%, transparent 70%), radial-gradient(ellipse 55% 45% at 95% 100%, rgba(200, 155, 60, 0.08) 0%, transparent 70%)',
      }}
    >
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
                  LEAGUEPARTY
                </span>
                <span className="rounded-full border border-[#0AC8B9]/35 bg-[#0AC8B9]/10 px-2 py-0.5 font-[var(--font-mono)] text-[11px] font-semibold text-[#0AC8B9]">
                  v{APP_VERSION}
                </span>
              </div>
              <p className="text-xs text-[#A09B8C]">
                League of Legends Mini-Game &amp; Party Arcade
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <a
              href={DISCORD_INVITE_URL}
              target="_blank"
              rel="noopener noreferrer"
              title="Join the LeagueParty Discord — bugs, ideas & LFG"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#5865F2]/50 bg-[#5865F2]/15 px-3.5 py-1.5 text-xs font-bold text-[#B9C2FF] transition hover:bg-[#5865F2]/25 hover:text-white"
            >
              <DiscordIcon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Discord</span>
            </a>

            <button
              type="button"
              onClick={() => onOpenParty()}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#0AC8B9]/45 bg-[#0AC8B9]/15 px-3.5 py-1.5 text-xs font-bold text-[#0AC8B9] transition hover:bg-[#0AC8B9]/25"
            >
              <Users className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Party Room</span>
            </button>

            <div
              className="hidden items-center gap-2 rounded-full border border-[#C89B3C]/30 bg-[#091428]/90 px-3.5 py-1.5 sm:flex"
              title="Combined best streak across Higher vs. Lower categories"
            >
              <Trophy className="h-3.5 w-3.5 text-[#C89B3C]" />
              <span className="text-xs font-medium text-[#A09B8C]">H/L Best</span>
              <span className="tabular-nums font-[var(--font-mono)] text-sm font-bold text-[#F0E6D2]">
                {totalHighScore}
              </span>
            </div>

            <AudioControls
              soundEnabled={soundEnabled}
              onToggleSound={onToggleSound}
              size="md"
            />
          </div>
        </header>

        {/* Hero Section */}
        <section className="py-7 text-center sm:py-9">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#C89B3C]/35 bg-[#C89B3C]/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-[#C89B3C]">
            <Gamepad2 className="h-3.5 w-3.5" />
            16 Modes · Solo &amp; Real-Time Party
          </div>
          <h1 className="mx-auto max-w-3xl font-[var(--font-display)] text-3xl font-extrabold tracking-wide text-[#F0E6D2] sm:text-5xl">
            How Well Do You Know{' '}
            <span className="bg-gradient-to-r from-[#C89B3C] via-[#F0E6D2] to-[#C89B3C] bg-clip-text text-transparent">
              The Rift?
            </span>
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-[#A09B8C] sm:text-base">
            Play solo Higher vs. Lower, test your kit &amp; shop mastery across 7 Knowledge
            mini-games, or open a live 4-letter party room with friends on Discord.
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleRandom}
              onPointerEnter={() => {
                prefetchSkinsData();
                prefetchGameDatasets();
              }}
              className="group inline-flex touch-manipulation items-center gap-2.5 rounded-full border border-[#C89B3C]/70 bg-gradient-to-r from-[#C89B3C] to-[#A67C2E] px-6 py-2.5 text-sm font-bold tracking-wide text-[#010A13] shadow-[0_0_28px_rgba(200,155,60,0.3)] transition hover:scale-[1.02] hover:brightness-110 active:scale-[0.99]"
            >
              <Shuffle className="h-4 w-4 transition-transform duration-300 group-hover:rotate-180" />
              Play Random Solo Game
            </button>

            <button
              type="button"
              onClick={() => onOpenParty()}
              className="inline-flex touch-manipulation items-center gap-2 rounded-full border border-[#0AC8B9]/60 bg-[#0AC8B9]/15 px-6 py-2.5 text-sm font-bold tracking-wide text-[#0AC8B9] transition hover:bg-[#0AC8B9]/25"
            >
              <Users className="h-4 w-4" />
              Host Party Room
            </button>
          </div>

          {/* Hub Section Tabs */}
          <div className="mt-7 inline-flex flex-wrap justify-center gap-1.5 rounded-full border border-white/10 bg-[#091428]/90 p-1">
            {(
              [
                ['all', 'All Games'],
                ['higher-lower', 'Higher vs. Lower (5)'],
                ['knowledge', 'Knowledge Games (7)'],
                ['party', 'Party Arena (4)'],
              ] as [HubFilter, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setFilter(id)}
                className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
                  filter === id
                    ? 'bg-[#C89B3C] text-[#010A13]'
                    : 'text-[#A09B8C] hover:text-[#F0E6D2]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </section>

        <main className="flex-1 space-y-10">
          {/* Party Arena Section */}
          {showParty && (
            <section className="space-y-4">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                <div>
                  <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.16em] text-[#0AC8B9]">
                    <Users className="h-3.5 w-3.5" /> Built for 2–8 Friends
                  </p>
                  <h2 className="font-[var(--font-display)] text-2xl font-bold text-[#F0E6D2]">
                    Group &amp; Party Arena
                  </h2>
                </div>

                <form onSubmit={handleQuickJoin} className="flex items-center gap-2">
                  <input
                    type="text"
                    maxLength={6}
                    value={quickCode}
                    onChange={(e) => setQuickCode(e.target.value.toUpperCase())}
                    placeholder="CODE"
                    className="w-24 rounded-xl border border-[#0AC8B9]/40 bg-[#091428] px-3 py-2 text-center font-[var(--font-mono)] text-xs font-bold tracking-[0.18em] text-[#0AC8B9] uppercase focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded-xl border border-[#0AC8B9]/60 bg-[#0AC8B9]/15 px-4 py-2 text-xs font-bold text-[#0AC8B9] hover:bg-[#0AC8B9]/25"
                  >
                    {quickCode.trim() ? 'Join Room' : 'Open Lobby'}
                  </button>
                </form>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {PARTY_GAMES.map((game) => {
                  const Icon = PARTY_ICONS[game.id];
                  return (
                    <div
                      key={game.id}
                      className="group relative flex min-h-[245px] flex-col justify-between overflow-hidden rounded-2xl border border-[#0AC8B9]/25 bg-[#091428] p-5 transition-all duration-300 hover:-translate-y-1 hover:border-[#0AC8B9]/70"
                    >
                      <div className="pointer-events-none absolute inset-0">
                        <SplashImage
                          champId={game.heroChampId}
                          skinNum={game.heroSkinNum}
                          alt={game.name}
                          loading="lazy"
                          className="h-full w-full object-cover object-[50%_20%] transition-transform duration-700 group-hover:scale-108"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#010A13] via-[#010A13]/78 to-[#010A13]/30" />
                      </div>

                      <div className="relative z-10 flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#010A13]/85 px-2.5 py-1 text-[11px] font-semibold text-[#F0E6D2]">
                          <Icon className="h-3.5 w-3.5" style={{ color: game.accentFrom }} />
                          {game.playerCount}
                        </span>
                        {game.supportsLocalPassPlay && (
                          <button
                            type="button"
                            onClick={() =>
                              onLaunchLocalParty(
                                game.id as 'imposter' | 'wavelength'
                              )
                            }
                            className="rounded-full border border-[#C89B3C]/45 bg-[#010A13]/85 px-2.5 py-1 text-[10px] font-bold text-[#C89B3C] hover:bg-[#C89B3C] hover:text-[#010A13]"
                          >
                            Pass &amp; Play
                          </button>
                        )}
                      </div>

                      <div className="relative z-10 mt-auto pt-10">
                        <p
                          className="text-[10px] font-bold uppercase tracking-[0.16em]"
                          style={{ color: game.accentFrom }}
                        >
                          {game.tagline}
                        </p>
                        <h3 className="mt-1 font-[var(--font-display)] text-lg font-bold text-[#F0E6D2]">
                          {game.name}
                        </h3>
                        <p className="mt-1 line-clamp-2 text-xs text-[#C8C3B8]">
                          {game.description}
                        </p>
                        <button
                          type="button"
                          onClick={() => onOpenParty()}
                          className="mt-3 flex w-full items-center justify-between border-t border-white/10 pt-2.5 text-xs font-bold uppercase tracking-wider text-[#0AC8B9] hover:text-[#F0E6D2]"
                        >
                          <span>Play With Friends</span>
                          <ArrowUpRight className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Knowledge Mini-Games Section */}
          {showKnowledge && (
            <section className="space-y-4">
              <div>
                <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.16em] text-[#C89B3C]">
                  <Compass className="h-3.5 w-3.5" /> Solo or Discord Screen-Share
                </p>
                <h2 className="font-[var(--font-display)] text-2xl font-bold text-[#F0E6D2]">
                  Knowledge &amp; Guessing Mini-Games
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {KNOWLEDGE_GAMES.map((game) => {
                  const Icon = KNOWLEDGE_ICONS[game.id];
                  const best = miniScores[game.id] ?? 0;
                  return (
                    <button
                      key={game.id}
                      type="button"
                      onClick={() => onSelectKnowledgeGame(game.id)}
                      onPointerEnter={prefetchGameDatasets}
                      className="group relative flex min-h-[225px] touch-manipulation flex-col justify-between overflow-hidden rounded-2xl border border-[#C89B3C]/25 bg-[#091428] p-5 text-left transition-all duration-300 hover:-translate-y-1 hover:border-[#C89B3C]/70 hover:shadow-[0_18px_48px_rgba(0,0,0,0.65)]"
                    >
                      <div className="pointer-events-none absolute inset-0">
                        <SplashImage
                          champId={game.heroChampId}
                          skinNum={game.heroSkinNum}
                          alt={game.name}
                          loading="lazy"
                          className="h-full w-full object-cover object-[50%_20%] transition-transform duration-700 group-hover:scale-108"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#010A13] via-[#010A13]/75 to-[#010A13]/25" />
                        <div
                          className="absolute inset-x-0 bottom-0 h-1 opacity-75 group-hover:opacity-100"
                          style={{
                            background: `linear-gradient(90deg, ${game.accentFrom}, ${game.accentTo})`,
                          }}
                        />
                      </div>

                      <div className="relative z-10 flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#010A13]/85 px-2.5 py-1 text-[11px] font-semibold text-[#F0E6D2]">
                          <Icon className="h-3.5 w-3.5" style={{ color: game.accentFrom }} />
                          {game.badgeText}
                        </span>
                        {best > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#C89B3C]/45 bg-[#010A13]/85 px-2.5 py-1 text-xs font-bold text-[#C89B3C]">
                            <Trophy className="h-3 w-3" /> {best}
                          </span>
                        )}
                      </div>

                      <div className="relative z-10 mt-auto pt-8">
                        <p
                          className="text-[11px] font-bold uppercase tracking-[0.16em]"
                          style={{ color: game.accentFrom }}
                        >
                          {game.tagline}
                        </p>
                        <h3 className="mt-1 font-[var(--font-display)] text-xl font-bold text-[#F0E6D2]">
                          {game.name}
                        </h3>
                        <p className="mt-1 line-clamp-2 text-xs text-[#C8C3B8]">
                          {game.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Classic Higher vs. Lower Section */}
          {showHigherLower && (
            <section className="space-y-4">
              <div>
                <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.16em] text-[#C89B3C]">
                  <Flame className="h-3.5 w-3.5" /> Classic Streak Mode
                </p>
                <h2 className="font-[var(--font-display)] text-2xl font-bold text-[#F0E6D2]">
                  Higher vs. Lower
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6">
                {CATEGORIES.map((category, idx) => {
                  const Icon = CATEGORY_ICONS[category.id];
                  const best = highScores[category.id] ?? 0;
                  const rank = getRankForScore(best);
                  const isSkinCategory =
                    category.id === 'skin-release' || category.id === 'skin-cost';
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
                      onPointerEnter={isSkinCategory ? prefetchSkinsData : undefined}
                      onTouchStart={isSkinCategory ? prefetchSkinsData : undefined}
                      className={`group relative flex min-h-[225px] touch-manipulation flex-col justify-between overflow-hidden rounded-2xl border border-[#C89B3C]/25 bg-[#091428] p-5 text-left transition-all duration-300 hover:-translate-y-1 hover:border-[#C89B3C]/70 hover:shadow-[0_18px_48px_rgba(0,0,0,0.65),0_0_32px_rgba(200,155,60,0.18)] focus-visible:outline-2 focus-visible:outline-[#0AC8B9] ${colSpan}`}
                    >
                      <div className="pointer-events-none absolute inset-0">
                        <SplashImage
                          champId={category.heroChampId}
                          skinNum={category.heroSkinNum}
                          alt={category.name}
                          loading={idx < 2 ? 'eager' : 'lazy'}
                          fetchPriority={idx === 0 ? 'high' : 'auto'}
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

                      <div className="relative z-10 flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#010A13]/85 px-3 py-1 text-xs font-semibold text-[#F0E6D2]">
                          <Icon
                            className="h-3.5 w-3.5"
                            style={{ color: category.accentFrom }}
                          />
                          {category.badgeText}
                        </span>

                        {best > 0 ? (
                          <span
                            className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold"
                            style={{
                              color: rank.color,
                              borderColor: rank.border,
                              backgroundColor: 'rgba(1, 10, 19, 0.85)',
                            }}
                          >
                            <Trophy className="h-3 w-3" />
                            <span className="tabular-nums">{best}</span>
                            <span className="hidden text-[10px] uppercase tracking-wider opacity-85 sm:inline">
                              · {rank.name}
                            </span>
                          </span>
                        ) : (
                          <span className="rounded-full border border-white/10 bg-[#010A13]/80 px-2.5 py-1 text-[11px] font-medium text-[#A09B8C]">
                            Unranked
                          </span>
                        )}
                      </div>

                      <div className="relative z-10 mt-auto pt-10">
                        <p
                          className="text-[11px] font-bold uppercase tracking-[0.16em]"
                          style={{ color: category.accentFrom }}
                        >
                          {category.tagline}
                        </p>
                        <h3 className="mt-1 font-[var(--font-display)] text-xl font-bold tracking-wide text-[#F0E6D2] sm:text-2xl">
                          {category.name}
                        </h3>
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
              </div>
            </section>
          )}
        </main>

        {/* Discord Community Banner */}
        <section className="mt-10 rounded-2xl border border-[#5865F2]/40 bg-gradient-to-r from-[#5865F2]/15 via-[#091428]/95 to-[#0AC8B9]/10 p-5 sm:p-6">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#5865F2]/50 bg-[#5865F2]/20 text-[#B9C2FF]">
                <DiscordIcon className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#B9C2FF]">
                  Community Hub
                </p>
                <h2 className="font-[var(--font-display)] text-lg font-bold text-[#F0E6D2] sm:text-xl">
                  Join the LeagueParty Discord
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#C8C3B8] sm:text-sm">
                  Report bugs, suggest new features &amp; game modes, or find fellow players to
                  squad up for Party Arena.
                </p>
              </div>
            </div>

            <a
              href={DISCORD_INVITE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-[#5865F2]/60 bg-[#5865F2] px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-white shadow-[0_0_24px_rgba(88,101,242,0.3)] transition hover:brightness-110"
            >
              <DiscordIcon className="h-4 w-4" />
              <span>Join Discord</span>
              <ArrowUpRight className="h-4 w-4" />
            </a>
          </div>
        </section>

        {/* Footer */}
        <footer className="mt-10 flex flex-col items-center justify-between gap-2 border-t border-white/10 pt-5 text-center text-[11px] text-[#7E7A6E] sm:flex-row sm:text-left">
          <p>
            Official champion, item &amp; skin data powered by Riot Games{' '}
            <a
              href={DRAGONTAIL_TARBALL_URL}
              target="_blank"
              rel="noreferrer"
              className="text-[#C89B3C]/85 underline decoration-[#C89B3C]/35 underline-offset-2 transition hover:text-[#F0E6D2]"
            >
              Data Dragon (Patch {DDRAGON_VERSION})
            </a>
            .
          </p>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 sm:justify-end">
            <a
              href="#privacy"
              onClick={(e) => {
                e.preventDefault();
                onOpenPrivacy();
              }}
              className="text-[#C89B3C]/85 underline decoration-[#C89B3C]/35 underline-offset-2 transition hover:text-[#F0E6D2]"
            >
              Privacy Policy
            </a>
            <p>
              LeagueParty isn&apos;t endorsed by Riot Games and doesn&apos;t reflect the views or
              opinions of Riot Games.
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}
