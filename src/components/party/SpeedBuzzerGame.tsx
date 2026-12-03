import { useEffect, useState } from 'react';
import { Check, Clock, Trophy, Zap } from 'lucide-react';
import { getChampionById } from '../../lib/datasets';
import { getChampionIconUrl } from '../../lib/ddragon';
import type {
  PartyGameAction,
  PlayerPublic,
  SpeedBuzzerView,
} from '../../shared/partyProtocol';
import { ChampionPicker } from '../shared/ChampionPicker';
import { SplashImage } from '../SplashImage';

interface SpeedBuzzerGameProps {
  view: SpeedBuzzerView;
  players: PlayerPublic[];
  isHost: boolean;
  onAction: (action: PartyGameAction) => void;
  onReturnToLobby: () => void;
}

export function SpeedBuzzerGame({
  view,
  players,
  isHost,
  onAction,
  onReturnToLobby,
}: SpeedBuzzerGameProps) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (view.myLockoutUntil <= Date.now()) return;
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, [view.myLockoutUntil]);

  const lockoutLeft = Math.max(0, Math.ceil((view.myLockoutUntil - now) / 1000));
  const answerChamp = view.answerChampId
    ? getChampionById(view.answerChampId)
    : null;

  if (view.phase === 'FINAL_PODIUM') {
    const sorted = [...players].sort((a, b) => b.score - a.score);
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-[#C89B3C]/45 bg-[#091428]/95 p-6 text-center">
        <Trophy className="mx-auto h-9 w-9 text-[#C89B3C]" />
        <h2 className="mt-2 font-[var(--font-display)] text-2xl font-extrabold text-[#F0E6D2]">
          Speed Buzzer Standings
        </h2>
        <div className="mt-4 space-y-2">
          {sorted.map((p, idx) => (
            <div
              key={p.id}
              className="flex items-center justify-between rounded-xl border border-white/10 bg-[#010A13]/80 px-4 py-2.5 text-sm"
            >
              <span className="font-bold text-[#F0E6D2]">
                #{idx + 1} {p.nickname}
              </span>
              <span className="font-[var(--font-mono)] font-bold text-[#C89B3C]">
                {p.score} pts
              </span>
            </div>
          ))}
        </div>
        {isHost && (
          <button
            type="button"
            onClick={onReturnToLobby}
            className="mt-5 rounded-xl bg-gradient-to-r from-[#C89B3C] to-[#A67C2E] px-6 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[#010A13]"
          >
            Back to Lobby
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto grid w-full max-w-5xl grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Main Clue Stage */}
      <div className="space-y-4 lg:col-span-8">
        <div className="rounded-2xl border border-[#C89B3C]/35 bg-[#091428]/90 p-5">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-widest text-[#C89B3C]">
              <Zap className="h-4 w-4" /> Round {view.roundIndex} / {view.totalRounds}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#0AC8B9]/40 bg-[#0AC8B9]/10 px-3 py-1 font-[var(--font-mono)] font-bold text-[#0AC8B9]">
              <Clock className="h-3.5 w-3.5" />
              {view.phase === 'COUNTDOWN'
                ? `Starting in ${view.stageSecondsLeft}s`
                : view.phase === 'ROUND_REVEAL'
                  ? `Next in ${view.stageSecondsLeft}s`
                  : `Stage ${view.clues.stage}/5 · ${view.stageSecondsLeft}s`}
            </span>
          </div>

          {view.phase === 'COUNTDOWN' ? (
            <div className="py-14 text-center">
              <p className="font-[var(--font-display)] text-4xl font-extrabold text-[#F0E6D2]">
                Get Ready!
              </p>
              <p className="mt-2 text-xs text-[#A09B8C]">
                Faster guesses earn up to 550 points.
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              {/* Clue Pills */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {view.clues.region && (
                  <div className="rounded-xl border border-[#C89B3C]/35 bg-[#010A13]/80 p-3.5">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-[#A09B8C]">
                      Clue 1 · Origin &amp; Era
                    </p>
                    <p className="mt-1 text-base font-bold text-[#F0E6D2]">
                      {view.clues.region} · {view.clues.releaseYear}
                    </p>
                  </div>
                )}

                {view.clues.positions && (
                  <div className="rounded-xl border border-[#0AC8B9]/35 bg-[#010A13]/80 p-3.5">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-[#A09B8C]">
                      Clue 2 · Kit Profile
                    </p>
                    <p className="mt-1 text-base font-bold text-[#F0E6D2]">
                      {view.clues.positions.join(' / ')} · {view.clues.resource} ·{' '}
                      {view.clues.rangeType}
                    </p>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                {view.clues.abilityIconUrl && (
                  <div className="flex flex-col items-center justify-center rounded-xl border border-white/10 bg-[#010A13]/80 p-4">
                    <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-[#A09B8C]">
                      Clue 3 · {view.clues.abilitySlot} Icon
                    </p>
                    <img
                      src={view.clues.abilityIconUrl}
                      alt="Ability Clue"
                      className="h-20 w-20 rounded-xl border-2 border-[#C89B3C]/50 object-cover"
                    />
                  </div>
                )}

                {view.clues.zoomSplashChampId && (
                  <div className="overflow-hidden rounded-xl border border-white/10 bg-[#010A13] sm:col-span-2">
                    <div className="relative h-44 w-full overflow-hidden">
                      <div
                        className="h-full w-full transition-transform duration-700"
                        style={{
                          transformOrigin: `${view.clues.focalX ?? 50}% ${view.clues.focalY ?? 40}%`,
                          transform:
                            view.clues.stage >= 5 || view.phase === 'ROUND_REVEAL'
                              ? 'scale(1)'
                              : 'scale(3.2)',
                        }}
                      >
                        <SplashImage
                          champId={view.clues.zoomSplashChampId}
                          alt="Splash Clue"
                          className="h-full w-full object-cover"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Input / Answer Reveal */}
              {view.phase === 'ACTIVE_ROUND' && !view.mySolved && (
                <div className="pt-1">
                  {lockoutLeft > 0 ? (
                    <div className="rounded-xl border border-red-500/40 bg-red-500/15 py-3 text-center text-xs font-bold text-red-200">
                      Wrong champion! Cooldown: {lockoutLeft}s...
                    </div>
                  ) : (
                    <ChampionPicker
                      onSelect={(champ) =>
                        onAction({
                          game: 'speed-buzzer',
                          type: 'SUBMIT_GUESS',
                          champId: champ.id,
                        })
                      }
                      autoFocus
                      placeholder="Buzz in with a champion name..."
                    />
                  )}
                </div>
              )}

              {(view.mySolved || view.phase === 'ROUND_REVEAL') && answerChamp && (
                <div className="flex items-center justify-between rounded-xl border border-emerald-400/50 bg-emerald-500/15 p-3.5">
                  <div className="flex items-center gap-3">
                    <img
                      src={getChampionIconUrl(answerChamp.id)}
                      alt={answerChamp.name}
                      className="h-11 w-11 rounded-lg border border-emerald-400 object-cover"
                    />
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                        {view.mySolved ? 'Locked In!' : 'Answer Revealed'}
                      </p>
                      <p className="font-[var(--font-display)] text-xl font-bold text-[#F0E6D2]">
                        {answerChamp.name}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Live Buzz Feed & Scoreboard */}
      <div className="rounded-2xl border border-white/10 bg-[#091428]/85 p-5 lg:col-span-4">
        <h3 className="mb-3 text-xs font-bold uppercase tracking-widest text-[#C89B3C]">
          Live Scoreboard
        </h3>
        <div className="space-y-2">
          {[...players]
            .sort((a, b) => b.score - a.score)
            .map((p) => {
              const solved = view.solvedPlayerIds.includes(p.id);
              const delta = view.roundPoints[p.id];
              return (
                <div
                  key={p.id}
                  className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs ${
                    solved
                      ? 'border-emerald-400/50 bg-emerald-500/15'
                      : 'border-white/10 bg-[#010A13]/75'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <img
                      src={getChampionIconUrl(p.avatarChampId)}
                      alt={p.nickname}
                      className="h-7 w-7 rounded-md object-cover"
                    />
                    <span className="truncate font-bold text-[#F0E6D2]">
                      {p.nickname}
                    </span>
                    {solved && <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />}
                  </div>
                  <div className="text-right font-[var(--font-mono)]">
                    <span className="font-bold text-[#C89B3C]">{p.score}</span>
                    {delta ? (
                      <span className="ml-1 text-[10px] text-emerald-300">
                        +{delta}
                      </span>
                    ) : null}
                  </div>
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
}
