import { useEffect, useMemo, useState } from 'react';
import { Check, Lock, Search, Shuffle, X } from 'lucide-react';
import { searchChampions } from '../../lib/championSearch';
import { CHAMPIONS } from '../../lib/datasets';
import { getChampionIconUrl } from '../../lib/ddragon';
import type { ChampionRecord } from '../../types/game';

const ROLE_FILTERS = ['All', 'Top', 'Jungle', 'Mid', 'Bot', 'Support'] as const;
type RoleFilter = (typeof ROLE_FILTERS)[number];

interface WavelengthChampionBrowserProps {
  onLockIn: (champion: ChampionRecord) => void;
  resetKey?: string | number;
  disabled?: boolean;
  promptHint?: string;
  emptyButtonLabel?: string;
  lockButtonPrefix?: string;
}

export function WavelengthChampionBrowser({
  onLockIn,
  resetKey,
  disabled = false,
  promptHint = 'Tap a champion below to preview, then lock in your clue.',
  emptyButtonLabel = 'Lock In Clue',
  lockButtonPrefix = 'Lock In',
}: WavelengthChampionBrowserProps) {
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('All');
  const [shuffleOrder, setShuffleOrder] = useState<ChampionRecord[] | null>(null);
  const [stagedChamp, setStagedChamp] = useState<ChampionRecord | null>(null);

  useEffect(() => {
    setQuery('');
    setRoleFilter('All');
    setShuffleOrder(null);
    setStagedChamp(null);
  }, [resetKey]);

  const baseRoster = shuffleOrder ?? CHAMPIONS;

  const filtered = useMemo(() => {
    const rolePool =
      roleFilter === 'All'
        ? baseRoster
        : baseRoster.filter((c) => c.positions.includes(roleFilter));
    return searchChampions(rolePool, query);
  }, [baseRoster, roleFilter, query]);

  const handleShuffle = () => {
    const copy = [...CHAMPIONS];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    setShuffleOrder(copy);
  };

  return (
    <div className="mx-auto w-full max-w-xl space-y-3 rounded-2xl border border-[#C89B3C]/35 bg-[#010A13]/85 p-3.5 text-left sm:p-4">
      {/* Search & Shuffle Row */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#C89B3C]" />
          <input
            type="text"
            value={query}
            disabled={disabled}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search all ${CHAMPIONS.length} champions (e.g. Jhin, asol, tf)...`}
            className="w-full rounded-xl border border-[#C89B3C]/35 bg-[#091428]/95 py-2 pr-8 pl-9 text-xs text-[#F0E6D2] placeholder-[#7E7A6E] focus:border-[#0AC8B9] focus:outline-none disabled:opacity-50 sm:text-sm"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute top-1/2 right-2.5 -translate-y-1/2 text-[#A09B8C] hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <button
          type="button"
          disabled={disabled}
          onClick={handleShuffle}
          title="Shuffle champion order for inspiration"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-white/15 bg-[#091428] px-3 py-2 text-xs font-bold text-[#0AC8B9] transition hover:border-[#0AC8B9] disabled:opacity-50"
        >
          <Shuffle className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Shuffle</span>
        </button>
      </div>

      {/* Lane Filter Pills + Count */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {ROLE_FILTERS.map((role) => {
            const active = roleFilter === role;
            return (
              <button
                key={role}
                type="button"
                disabled={disabled}
                onClick={() => setRoleFilter(role)}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
                  active
                    ? 'border-[#0AC8B9] bg-[#0AC8B9]/20 text-[#0AC8B9]'
                    : 'border-white/10 bg-white/5 text-[#A09B8C] hover:border-[#C89B3C]/50 hover:text-[#F0E6D2]'
                }`}
              >
                {role}
              </button>
            );
          })}
        </div>
        <span className="text-[11px] font-semibold text-[#A09B8C]">
          {filtered.length} champs
        </span>
      </div>

      {/* Always-visible Staged Selection & Lock-In Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#C89B3C]/35 bg-[#091428]/95 px-3 py-2.5">
        {stagedChamp ? (
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src={getChampionIconUrl(stagedChamp.id)}
              alt={stagedChamp.name}
              className="h-10 w-10 shrink-0 rounded-lg border border-[#0AC8B9] object-cover"
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold text-[#F0E6D2]">
                {stagedChamp.name}
              </p>
              <p className="truncate text-[11px] text-[#A09B8C]">
                {stagedChamp.positions.join(' / ')} · {stagedChamp.region}
              </p>
            </div>
          </div>
        ) : (
          <p className="text-xs text-[#A09B8C]">
            {promptHint}
          </p>
        )}

        <div className="flex items-center gap-2">
          {stagedChamp && (
            <button
              type="button"
              disabled={disabled}
              onClick={() => setStagedChamp(null)}
              className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-semibold text-[#C8C3B8] hover:text-white"
            >
              Clear
            </button>
          )}
          <button
            type="button"
            disabled={disabled || !stagedChamp}
            onClick={() => stagedChamp && onLockIn(stagedChamp)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0AC8B9] to-[#0891B2] px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-[#010A13] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Lock className="h-3.5 w-3.5" />
            {stagedChamp ? `${lockButtonPrefix} ${stagedChamp.name}` : emptyButtonLabel}
          </button>
        </div>
      </div>

      {/* Scrollable Full Champion Grid */}
      <div className="grid max-h-60 grid-cols-3 gap-1.5 overflow-y-auto pr-1 sm:max-h-64 sm:grid-cols-4 md:grid-cols-5">
        {filtered.map((champ) => {
          const isSelected = stagedChamp?.id === champ.id;
          return (
            <button
              key={champ.id}
              type="button"
              disabled={disabled}
              onClick={() => setStagedChamp(champ)}
              className={`group relative flex flex-col items-center gap-1 rounded-xl border p-1.5 text-center transition ${
                isSelected
                  ? 'border-[#0AC8B9] bg-[#0AC8B9]/20 shadow-[0_0_14px_rgba(10,200,185,0.22)]'
                  : 'border-white/10 bg-[#091428]/70 hover:border-[#C89B3C]/60 hover:bg-[#091428]'
              }`}
            >
              {isSelected && (
                <span className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#0AC8B9] text-[#010A13]">
                  <Check className="h-2.5 w-2.5 stroke-[3]" />
                </span>
              )}
              <img
                src={getChampionIconUrl(champ.id)}
                alt={champ.name}
                loading="lazy"
                className="h-12 w-12 rounded-lg border border-[#C89B3C]/30 object-cover"
              />
              <span className="w-full truncate text-[11px] font-bold text-[#F0E6D2]">
                {champ.name}
              </span>
            </button>
          );
        })}
        {filtered.length === 0 && (
          <p className="col-span-full py-6 text-center text-xs text-[#7E7A6E]">
            No champions match &ldquo;{query}&rdquo;.
          </p>
        )}
      </div>
    </div>
  );
}
