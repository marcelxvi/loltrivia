import { Check, Trophy } from 'lucide-react';
import { getChampionIconUrl } from '../../lib/ddragon';
import type { PlayerPublic } from '../../shared/partyProtocol';

export interface LeaderboardPlayerMeta {
  badge?: string;
  badgeTone?: 'gold' | 'teal' | 'emerald' | 'rose' | 'purple' | 'muted';
  dotColor?: string;
  roundDelta?: number | null;
  highlighted?: boolean;
  checkmark?: boolean;
}

interface PartyLeaderboardProps {
  players: PlayerPublic[];
  myPlayerId?: string;
  title?: string;
  playerMeta?: Record<string, LeaderboardPlayerMeta>;
  compact?: boolean;
}

const BADGE_CLASSES: Record<
  NonNullable<LeaderboardPlayerMeta['badgeTone']>,
  string
> = {
  gold: 'border-[#C89B3C]/50 bg-[#C89B3C]/15 text-[#C89B3C]',
  teal: 'border-[#0AC8B9]/50 bg-[#0AC8B9]/15 text-[#0AC8B9]',
  emerald: 'border-emerald-400/50 bg-emerald-500/20 text-emerald-300',
  rose: 'border-rose-400/50 bg-rose-500/15 text-rose-200',
  purple: 'border-purple-400/50 bg-purple-500/15 text-purple-200',
  muted: 'border-white/15 bg-white/5 text-[#A09B8C]',
};

function rankColor(rank: number): string {
  if (rank === 1) return 'text-[#C89B3C]';
  if (rank === 2) return 'text-slate-200';
  if (rank === 3) return 'text-amber-500';
  return 'text-[#7E7A6E]';
}

export function PartyLeaderboard({
  players,
  myPlayerId,
  title = 'Live Leaderboard',
  playerMeta,
  compact = false,
}: PartyLeaderboardProps) {
  const sorted = [...players].sort((a, b) => b.score - a.score);

  return (
    <div
      className={`rounded-2xl border border-white/10 bg-[#091428]/85 ${
        compact ? 'p-3' : 'p-4 sm:p-5'
      }`}
    >
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-[#C89B3C]">
          <Trophy className="h-3.5 w-3.5" />
          {title}
        </h3>
        <span className="text-[11px] font-semibold text-[#7E7A6E]">
          {players.length} Players
        </span>
      </div>

      <div
        className={`space-y-1.5 ${
          compact ? 'max-h-44 overflow-y-auto pr-1' : ''
        }`}
      >
        {sorted.map((p, idx) => {
          const meta = playerMeta?.[p.id];
          const isMe = p.id === myPlayerId;
          const rank = idx + 1;
          const badgeTone = meta?.badgeTone ?? 'muted';

          return (
            <div
              key={p.id}
              className={`flex items-center justify-between gap-2 rounded-xl border ${
                compact ? 'px-2.5 py-1.5' : 'px-3 py-2'
              } text-xs transition ${
                meta?.highlighted
                  ? 'border-emerald-400/50 bg-emerald-500/15'
                  : isMe
                    ? 'border-[#0AC8B9]/40 bg-[#0AC8B9]/10'
                    : 'border-white/10 bg-[#010A13]/75'
              } ${!p.connected ? 'opacity-60' : ''}`}
            >
              <div className="flex min-w-0 items-center gap-2">
                <span
                  className={`w-5 shrink-0 font-[var(--font-mono)] text-[11px] font-extrabold ${rankColor(
                    rank
                  )}`}
                >
                  #{rank}
                </span>
                <img
                  src={getChampionIconUrl(p.avatarChampId)}
                  alt={p.nickname}
                  className={`${
                    compact ? 'h-6 w-6' : 'h-7 w-7'
                  } shrink-0 rounded-md border border-[#C89B3C]/35 object-cover`}
                />
                {meta?.dotColor && (
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/30"
                    style={{ backgroundColor: meta.dotColor }}
                  />
                )}
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate font-bold text-[#F0E6D2]">
                      {p.nickname}
                    </span>
                    {isMe && (
                      <span className="shrink-0 text-[10px] font-semibold uppercase text-[#0AC8B9]">
                        (You)
                      </span>
                    )}
                    {meta?.checkmark && (
                      <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    )}
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {meta?.badge && (
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${BADGE_CLASSES[badgeTone]}`}
                  >
                    {meta.badge}
                  </span>
                )}
                <div className="text-right font-[var(--font-mono)]">
                  <span className="font-bold text-[#C89B3C]">{p.score}</span>
                  {typeof meta?.roundDelta === 'number' && meta.roundDelta > 0 && (
                    <span className="ml-1 text-[10px] font-bold text-emerald-300">
                      +{meta.roundDelta}
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
