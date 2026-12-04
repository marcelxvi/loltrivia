import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Eye, EyeOff, HelpCircle, RotateCcw, Send, ShieldAlert, Trophy, Users, Vote, X } from 'lucide-react';
import { useBackgroundMusic } from '../../lib/bgm';
import { CHAMPIONS, getChampionById } from '../../lib/datasets';
import { getChampionIconUrl } from '../../lib/ddragon';
import { buildImposterRoundSummary } from '../../lib/imposterSummary';
import {
  playLockInSound,
  playPhaseStartSound,
  playRevealSound,
} from '../../lib/sound';
import {
  IMPOSTER_NO_ONE_VOTE,
  type ImposterView,
  type PartyGameAction,
  type PlayerPublic,
} from '../../shared/partyProtocol';
import type { ChampionRecord } from '../../types/game';
import { GameShell } from '../shared/GameShell';
import { SplashImage } from '../SplashImage';
import { PartyHowToPlay } from './PartyHowToPlay';
import { PartyLeaderboard, type LeaderboardPlayerMeta } from './PartyLeaderboard';
import { WavelengthChampionBrowser } from './WavelengthChampionBrowser';

interface OnlineImposterProps {
  mode: 'online';
  view: ImposterView;
  players: PlayerPublic[];
  myPlayerId: string;
  isHost: boolean;
  soundEnabled: boolean;
  onAction: (action: PartyGameAction) => void;
  onReturnToLobby: () => void;
}

interface LocalImposterProps {
  mode: 'local';
  soundEnabled: boolean;
  onToggleSound: () => void;
  musicEnabled: boolean;
  onToggleMusic: () => void;
  onBackToMenu: () => void;
}

type ChampionImposterGameProps = OnlineImposterProps | LocalImposterProps;

export function ChampionImposterGame(props: ChampionImposterGameProps) {
  if (props.mode === 'local') {
    return <LocalPassPlayImposter {...props} />;
  }
  return <OnlineImposter {...props} />;
}

function OnlineImposter({
  view,
  players,
  myPlayerId,
  isHost,
  soundEnabled,
  onAction,
  onReturnToLobby,
}: OnlineImposterProps) {
  const [hideCard, setHideCard] = useState(false);
  const [clueInput, setClueInput] = useState('');
  const prevPhaseRef = useRef(view.phase);
  const prevTurnRef = useRef(view.activeTurnPlayerId);

  const playerMap = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);
  const myChamp = view.myChampionId ? getChampionById(view.myChampionId) : null;
  const roundSummary = useMemo(
    () => (view.phase === 'ROUND_RESULT' ? buildImposterRoundSummary(view, players) : null),
    [view, players]
  );

  const isMyTurn = view.activeTurnPlayerId === myPlayerId;
  const hasVoted = view.votedPlayerIds.includes(myPlayerId);

  useEffect(() => {
    const prevPhase = prevPhaseRef.current;
    const prevTurn = prevTurnRef.current;
    prevPhaseRef.current = view.phase;
    prevTurnRef.current = view.activeTurnPlayerId;

    if (prevPhase !== view.phase) {
      if (view.phase === 'VOTING' || view.phase === 'IMPOSTER_GUESS') {
        playPhaseStartSound(soundEnabled);
      } else if (view.phase === 'ROUND_RESULT') {
        if (view.roundTwist === 'all-imposters') {
          playRevealSound('mid', soundEnabled);
        } else if (view.roundTwist === 'no-imposters') {
          playRevealSound(view.winner === 'crew' ? 'high' : 'low', soundEnabled);
        } else {
          const myWin =
            (view.winner === 'crew' && view.myRole === 'crew') ||
            (view.winner === 'imposter' && view.myRole === 'imposter');
          playRevealSound(myWin ? 'high' : 'low', soundEnabled);
        }
      }
      return;
    }

    if (
      view.phase === 'CLUE_TURN' &&
      view.activeTurnPlayerId === myPlayerId &&
      prevTurn !== myPlayerId
    ) {
      playPhaseStartSound(soundEnabled);
    }
  }, [
    view.phase,
    view.activeTurnPlayerId,
    view.winner,
    view.roundTwist,
    view.myRole,
    myPlayerId,
    soundEnabled,
  ]);

  const leaderboardMeta = useMemo(() => {
    const meta: Record<string, LeaderboardPlayerMeta> = {};
    for (const p of players) {
      if (view.phase === 'ROLE_REVEAL') {
        const ready = view.readyPlayerIds.includes(p.id);
        meta[p.id] = {
          badge: ready ? 'Ready' : undefined,
          badgeTone: ready ? 'emerald' : 'muted',
          checkmark: ready,
          highlighted: ready,
        };
      } else if (view.phase === 'CLUE_TURN') {
        const turn = p.id === view.activeTurnPlayerId;
        meta[p.id] = {
          badge: turn ? 'Turn' : undefined,
          badgeTone: turn ? 'teal' : 'muted',
          highlighted: turn,
        };
      } else if (view.phase === 'VOTING') {
        const voted = view.votedPlayerIds.includes(p.id);
        meta[p.id] = {
          badge: voted ? 'Voted' : undefined,
          badgeTone: voted ? 'emerald' : 'muted',
          checkmark: voted,
          highlighted: voted,
        };
      } else if (view.phase === 'IMPOSTER_GUESS') {
        const accused = p.id === view.accusedPlayerId;
        meta[p.id] = {
          badge: accused ? 'Accused' : undefined,
          badgeTone: accused ? 'rose' : 'muted',
        };
      } else if (view.phase === 'ROUND_RESULT') {
        const isImp = view.imposterIds?.includes(p.id) ?? false;
        meta[p.id] = {
          badge: isImp ? 'Imposter' : 'Crew',
          badgeTone: isImp ? 'rose' : 'teal',
        };
      }
    }
    return meta;
  }, [
    players,
    view.phase,
    view.readyPlayerIds,
    view.activeTurnPlayerId,
    view.votedPlayerIds,
    view.accusedPlayerId,
    view.imposterIds,
  ]);

  const handleClueSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = clueInput.trim();
    if (!cleaned) return;
    playLockInSound(soundEnabled);
    onAction({ game: 'imposter', type: 'SUBMIT_CLUE', clue: cleaned });
    setClueInput('');
  };

  return (
    <div className="mx-auto grid w-full max-w-5xl grid-cols-1 gap-5 lg:grid-cols-12">
      <div className="flex flex-col gap-5 lg:col-span-8">
      {/* Secret Role Card */}
      {view.phase !== 'ROUND_RESULT' && (
        <div className="rounded-2xl border border-[#C89B3C]/40 bg-[#091428]/90 p-5">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-bold uppercase tracking-widest text-[#C89B3C]">
              Round {view.roundNumber} · Secret Card
            </span>
            <button
              type="button"
              onClick={() => setHideCard((h) => !h)}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold text-[#C8C3B8] hover:text-white"
            >
              {hideCard ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              {hideCard ? 'Reveal Card' : 'Hide (Screen Share Safe)'}
            </button>
          </div>

          {hideCard ? (
            <div className="mt-4 rounded-xl border border-dashed border-white/20 bg-[#010A13]/80 py-6 text-center text-sm text-[#A09B8C]">
              Card hidden. Tap &ldquo;Reveal Card&rdquo; to peek privately.
            </div>
          ) : myChamp ? (
            <div className="mt-4 flex items-center gap-4 rounded-xl border border-[#0AC8B9]/40 bg-[#010A13]/80 p-4">
              <img
                src={getChampionIconUrl(myChamp.id)}
                alt={myChamp.name}
                className="h-16 w-16 rounded-xl border-2 border-[#C89B3C] object-cover"
              />
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#0AC8B9]">
                  Your Champion
                </p>
                <h2 className="font-[var(--font-display)] text-2xl font-extrabold text-[#F0E6D2]">
                  {myChamp.name}
                </h2>
                <p className="text-xs text-[#A09B8C]">
                  {myChamp.positions.join(' / ')} · {myChamp.region}
                </p>
              </div>
            </div>
          ) : (
            <div className="mt-4 flex items-center gap-4 rounded-xl border border-red-500/50 bg-red-500/10 p-4">
              <ShieldAlert className="h-12 w-12 shrink-0 text-red-400" />
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-red-400">
                  Secret Role
                </p>
                <h2 className="font-[var(--font-display)] text-2xl font-extrabold text-[#F0E6D2]">
                  YOU ARE THE IMPOSTER
                </h2>
                <p className="text-xs text-[#C8C3B8]">
                  Listen carefully to everyone&apos;s clues and blend in without getting voted out!
                </p>
              </div>
            </div>
          )}

          {view.phase === 'ROLE_REVEAL' && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-[#A09B8C]">
                Ready: {view.readyPlayerIds.length}/{players.length}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => onAction({ game: 'imposter', type: 'READY_TOGGLE' })}
                  className={`rounded-xl px-4 py-2 text-xs font-bold uppercase tracking-wider transition ${
                    view.myReady
                      ? 'border border-emerald-400 bg-emerald-500/20 text-emerald-200'
                      : 'bg-gradient-to-r from-[#C89B3C] to-[#A67C2E] text-[#010A13]'
                  }`}
                >
                  {view.myReady ? 'Ready ✓' : "I've Seen My Card"}
                </button>
                {isHost && (
                  <button
                    type="button"
                    onClick={() => onAction({ game: 'imposter', type: 'START_CLUES' })}
                    className="rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-xs font-bold text-[#F0E6D2] hover:bg-white/15"
                  >
                    Start Clues Now
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Clue Board & Turn Input */}
      {(view.phase === 'CLUE_TURN' || view.phase === 'VOTING' || view.phase === 'IMPOSTER_GUESS') && (
        <div className="rounded-2xl border border-white/10 bg-[#091428]/85 p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold uppercase tracking-wider text-[#F0E6D2]">
              Clues (Round {view.currentClueRound}/{view.totalClueRounds})
            </h3>
            {view.activeTurnPlayerId && (
              <span className="rounded-full border border-[#0AC8B9]/40 bg-[#0AC8B9]/10 px-3 py-1 text-xs font-semibold text-[#0AC8B9]">
                Turn: {playerMap.get(view.activeTurnPlayerId)?.nickname}
              </span>
            )}
          </div>

          {view.clues.length > 0 ? (
            <div className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {view.clues.map((c, idx) => (
                <div
                  key={`${c.playerId}-${c.round}-${idx}`}
                  className="flex items-center justify-between rounded-xl border border-white/10 bg-[#010A13]/75 px-3.5 py-2.5 text-sm"
                >
                  <span className="text-xs font-semibold text-[#A09B8C]">
                    {playerMap.get(c.playerId)?.nickname} (R{c.round})
                  </span>
                  <span className="font-bold text-[#F0E6D2]">“{c.clue}”</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="mb-4 text-xs text-[#7E7A6E]">No clues submitted yet.</p>
          )}

          {view.phase === 'CLUE_TURN' && isMyTurn && (
            <form onSubmit={handleClueSubmit} className="flex gap-2">
              <input
                type="text"
                maxLength={28}
                value={clueInput}
                onChange={(e) => setClueInput(e.target.value)}
                placeholder="Type your 1-word clue..."
                autoFocus
                className="flex-1 rounded-xl border border-[#0AC8B9]/50 bg-[#010A13] px-4 py-2.5 text-sm text-[#F0E6D2] focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0AC8B9] to-[#0891B2] px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[#010A13]"
              >
                <Send className="h-3.5 w-3.5" /> Send
              </button>
            </form>
          )}
        </div>
      )}

      {/* Voting Grid */}
      {view.phase === 'VOTING' && (
        <div className="rounded-2xl border border-[#EF4444]/35 bg-[#091428]/90 p-5">
          <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-[#EF4444]">
            <Vote className="h-4 w-4" /> Vote Out the Imposter ({view.votedPlayerIds.length}/{players.length})
          </h3>
          <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {players.map((p) => (
              <button
                key={p.id}
                type="button"
                disabled={hasVoted}
                onClick={() => {
                  playLockInSound(soundEnabled);
                  onAction({
                    game: 'imposter',
                    type: 'CAST_VOTE',
                    targetPlayerId: p.id,
                  });
                }}
                className="flex flex-col items-center gap-2 rounded-xl border border-white/15 bg-[#010A13]/80 p-3 transition hover:border-[#EF4444] disabled:opacity-60"
              >
                <img
                  src={getChampionIconUrl(p.avatarChampId)}
                  alt={p.nickname}
                  className="h-11 w-11 rounded-lg object-cover"
                />
                <span className="truncate text-xs font-bold text-[#F0E6D2]">
                  {p.nickname}
                </span>
                {view.votedPlayerIds.includes(p.id) && (
                  <span className="text-[10px] font-semibold text-emerald-400">Voted ✓</span>
                )}
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={hasVoted}
            onClick={() => {
              playLockInSound(soundEnabled);
              onAction({
                game: 'imposter',
                type: 'CAST_VOTE',
                targetPlayerId: IMPOSTER_NO_ONE_VOTE,
              });
            }}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-[#0AC8B9]/40 bg-[#0AC8B9]/10 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-[#0AC8B9] transition hover:bg-[#0AC8B9]/20 disabled:opacity-50"
          >
            <Check className="h-3.5 w-3.5" />
            Vote: No Imposter! (Everyone is Crew)
          </button>
        </div>
      )}

      {/* Imposter Last-Chance Guess */}
      {view.phase === 'IMPOSTER_GUESS' && (
        <div className="rounded-2xl border border-[#C89B3C]/50 bg-[#091428]/95 p-5 text-center">
          <p className="text-xs font-bold uppercase tracking-widest text-[#C89B3C]">
            Imposter Caught!
          </p>
          <h3 className="mt-1 font-[var(--font-display)] text-xl font-bold text-[#F0E6D2]">
            {playerMap.get(view.accusedPlayerId ?? '')?.nickname} gets one last shot to guess the champion!
          </h3>
          {view.myRole === 'imposter' ? (
            <div className="mx-auto mt-4 max-w-xl">
              <WavelengthChampionBrowser
                resetKey={view.roundNumber}
                promptHint="Tap a champion below to preview, then lock in your final guess."
                emptyButtonLabel="Lock In Guess"
                lockButtonPrefix="Guess"
                onLockIn={(champ) => {
                  playLockInSound(soundEnabled);
                  onAction({
                    game: 'imposter',
                    type: 'IMPOSTER_GUESS_CHAMP',
                    champId: champ.id,
                  });
                }}
              />
            </div>
          ) : (
            <p className="mt-2 text-xs text-[#A09B8C]">
              Waiting for the caught Imposter&apos;s final guess...
            </p>
          )}
        </div>
      )}

      {/* Round Result */}
      {view.phase === 'ROUND_RESULT' && roundSummary && (
        <div className="rounded-2xl border border-[#C89B3C]/45 bg-[#091428]/95 p-6 text-center">
          <div className="space-y-1.5">
            <p
              className={`text-xs font-bold uppercase tracking-[0.18em] ${
                view.roundTwist === 'all-imposters'
                  ? 'text-purple-300'
                  : roundSummary.tone === 'crew'
                    ? 'text-emerald-400'
                    : roundSummary.tone === 'chaos'
                      ? 'text-amber-300'
                      : 'text-red-400'
              }`}
            >
              {roundSummary.badge}
            </p>
            <h3 className="font-[var(--font-display)] text-xl font-extrabold text-[#F0E6D2] sm:text-2xl">
              {roundSummary.headline}
            </h3>
            <p className="text-xs text-[#C8C3B8]">{roundSummary.subtitle}</p>
          </div>

          {roundSummary.actualChampion && roundSummary.guessedChampion ? (
            <div className="mt-5 grid grid-cols-1 gap-3 text-left sm:grid-cols-2">
              <div className="rounded-xl border border-[#C89B3C]/50 bg-[#010A13]/85 p-3.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#C89B3C]">
                  Actual Champion
                </p>
                <div className="mt-2.5 flex items-center gap-3">
                  <img
                    src={getChampionIconUrl(roundSummary.actualChampion.id)}
                    alt={roundSummary.actualChampion.name}
                    className="h-12 w-12 shrink-0 rounded-xl border-2 border-[#C89B3C] object-cover"
                  />
                  <div className="min-w-0">
                    <p className="truncate font-[var(--font-display)] text-lg font-bold text-[#F0E6D2]">
                      {roundSummary.actualChampion.name}
                    </p>
                    <p className="truncate text-xs text-[#A09B8C]">
                      {roundSummary.actualChampion.positions.join(' / ')} ·{' '}
                      {roundSummary.actualChampion.region}
                    </p>
                  </div>
                </div>
              </div>

              <div
                className={`rounded-xl border p-3.5 ${
                  roundSummary.guessOutcome === 'match'
                    ? 'border-red-500/50 bg-red-500/10'
                    : 'border-white/15 bg-[#010A13]/80'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-[11px] font-bold uppercase tracking-wider text-[#A09B8C]">
                    {roundSummary.guesserName
                      ? `${roundSummary.guesserName}'s Guess`
                      : "Imposter's Guess"}
                  </p>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                      roundSummary.guessOutcome === 'match'
                        ? 'border-red-400/50 bg-red-500/20 text-red-200'
                        : 'border-rose-400/40 bg-rose-500/15 text-rose-200'
                    }`}
                  >
                    {roundSummary.guessOutcome === 'match' ? (
                      <>
                        <Check className="h-3 w-3" /> Exact Match
                      </>
                    ) : (
                      <>
                        <X className="h-3 w-3" /> Wrong Guess
                      </>
                    )}
                  </span>
                </div>
                <div className="mt-2.5 flex items-center gap-3">
                  <img
                    src={getChampionIconUrl(roundSummary.guessedChampion.id)}
                    alt={roundSummary.guessedChampion.name}
                    className={`h-12 w-12 shrink-0 rounded-xl border-2 object-cover ${
                      roundSummary.guessOutcome === 'match'
                        ? 'border-red-400'
                        : 'border-white/25'
                    }`}
                  />
                  <div className="min-w-0">
                    <p className="truncate font-[var(--font-display)] text-lg font-bold text-[#F0E6D2]">
                      {roundSummary.guessedChampion.name}
                    </p>
                    <p className="truncate text-xs text-[#A09B8C]">
                      {roundSummary.guessedChampion.positions.join(' / ')} ·{' '}
                      {roundSummary.guessedChampion.region}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            roundSummary.actualChampion && (
              <div className="mx-auto mt-5 flex max-w-sm items-center justify-center gap-3 rounded-xl border border-[#C89B3C]/45 bg-[#010A13]/85 p-3.5 text-left">
                <img
                  src={getChampionIconUrl(roundSummary.actualChampion.id)}
                  alt={roundSummary.actualChampion.name}
                  className="h-14 w-14 shrink-0 rounded-xl border-2 border-[#C89B3C] object-cover"
                />
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#C89B3C]">
                    Actual Champion
                  </p>
                  <p className="truncate font-[var(--font-display)] text-2xl font-bold text-[#F0E6D2]">
                    {roundSummary.actualChampion.name}
                  </p>
                  <p className="truncate text-xs text-[#A09B8C]">
                    {roundSummary.actualChampion.positions.join(' / ')} ·{' '}
                    {roundSummary.actualChampion.region}
                  </p>
                </div>
              </div>
            )
          )}

          {view.roundTwist !== 'all-imposters' && roundSummary.imposterNames.length > 0 && (
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {roundSummary.imposterNames.map((name, idx) => (
                <span
                  key={`${name}-${idx}`}
                  className="rounded-full border border-red-500/40 bg-red-500/15 px-3 py-1 text-xs font-bold text-red-200"
                >
                  Imposter: {name}
                </span>
              ))}
            </div>
          )}

          {roundSummary.votes.length > 0 && (
            <div className="mt-4 rounded-xl border border-white/10 bg-[#010A13]/60 px-3.5 py-2.5">
              <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#A09B8C]">
                Votes
              </p>
              <div className="flex flex-wrap justify-center gap-1.5">
                {roundSummary.votes.map((v, idx) => (
                  <span
                    key={`${v.voterName}-${idx}`}
                    className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-[#C8C3B8]"
                  >
                    <strong className="text-[#F0E6D2]">{v.voterName}</strong> →{' '}
                    <span
                      className={
                        v.votedNoImposter ? 'font-semibold text-[#0AC8B9]' : 'text-[#F0E6D2]'
                      }
                    >
                      {v.targetLabel}
                    </span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {isHost && (
            <div className="mt-5 flex justify-center gap-3">
              <button
                type="button"
                onClick={() => onAction({ game: 'imposter', type: 'NEXT_ROUND' })}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#C89B3C] to-[#A67C2E] px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[#010A13]"
              >
                <RotateCcw className="h-4 w-4" /> Next Round
              </button>
              <button
                type="button"
                onClick={onReturnToLobby}
                className="rounded-xl border border-white/15 bg-white/5 px-5 py-2.5 text-xs font-bold text-[#F0E6D2]"
              >
                Back to Lobby
              </button>
            </div>
          )}
        </div>
      )}
      </div>

      {/* Live Leaderboard */}
      <div className="lg:col-span-4">
        <PartyLeaderboard
          players={players}
          myPlayerId={myPlayerId}
          playerMeta={leaderboardMeta}
        />
      </div>
    </div>
  );
}

// ---------------- Local Pass-and-Play Imposter ----------------
function LocalPassPlayImposter({
  soundEnabled,
  onToggleSound,
  musicEnabled,
  onToggleMusic,
  onBackToMenu,
}: LocalImposterProps) {
  useBackgroundMusic(true, musicEnabled);
  const [showIntro, setShowIntro] = useState(true);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [playerCount, setPlayerCount] = useState(4);
  const [imposterCount, setImposterCount] = useState(1);
  const [decoyMode, setDecoyMode] = useState(false);
  const [twistRounds, setTwistRounds] = useState(true);
  const [localTwist, setLocalTwist] = useState<'normal' | 'all-imposters' | 'no-imposters'>('normal');
  const [phase, setPhase] = useState<'setup' | 'pass' | 'discuss' | 'reveal'>('setup');
  const [secretChamp, setSecretChamp] = useState<ChampionRecord>(CHAMPIONS[0]);
  const [decoyChamp, setDecoyChamp] = useState<ChampionRecord>(CHAMPIONS[1]);
  const [decoyByIdx, setDecoyByIdx] = useState<ChampionRecord[]>([]);
  const [imposterIdxSet, setImposterIdxSet] = useState<Set<number>>(new Set());
  const [cursor, setCursor] = useState(0);
  const [revealedCard, setRevealedCard] = useState(false);

  const startLocalGame = () => {
    const secret = CHAMPIONS[Math.floor(Math.random() * CHAMPIONS.length)];
    const sameRole = CHAMPIONS.filter(
      (c) => c.id !== secret.id && c.role === secret.role
    );
    const decoyPool = sameRole.length > 0 ? sameRole : CHAMPIONS.filter((c) => c.id !== secret.id);
    const decoy = decoyPool[Math.floor(Math.random() * decoyPool.length)];

    const indices = Array.from({ length: playerCount }, (_, i) => i);
    for (let i = indices.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }

    const roll = Math.random();
    let twist: 'normal' | 'all-imposters' | 'no-imposters' = 'normal';
    if (twistRounds && playerCount >= 3) {
      if (roll < 0.05) twist = 'all-imposters';
      else if (roll < 0.10) twist = 'no-imposters';
    }

    const shuffledDecoys = [...decoyPool];
    for (let i = shuffledDecoys.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffledDecoys[i], shuffledDecoys[j]] = [shuffledDecoys[j], shuffledDecoys[i]];
    }

    setLocalTwist(twist);
    setSecretChamp(secret);
    setDecoyChamp(decoy);
    setDecoyByIdx(
      Array.from({ length: playerCount }, (_, idx) => shuffledDecoys[idx % shuffledDecoys.length])
    );
    setImposterIdxSet(
      twist === 'all-imposters'
        ? new Set(indices)
        : twist === 'no-imposters'
          ? new Set()
          : new Set(indices.slice(0, imposterCount))
    );
    setCursor(0);
    setRevealedCard(false);
    setPhase('pass');
  };

  const isCurrentImposter = imposterIdxSet.has(cursor);

  return (
    <GameShell
      title="Champion Imposter · Pass & Play"
      subtitle="Pass one phone or laptop around the group"
      accentColor="#EF4444"
      soundEnabled={soundEnabled}
      onToggleSound={onToggleSound}
      musicEnabled={musicEnabled}
      onToggleMusic={onToggleMusic}
      onBackToMenu={onBackToMenu}
      rightSlot={
        <button
          type="button"
          onClick={() => setShowRulesModal(true)}
          className="inline-flex items-center gap-1 rounded-full border border-[#C89B3C]/35 bg-white/5 px-3 py-1 text-xs font-semibold text-[#C89B3C] hover:border-[#C89B3C]"
        >
          <HelpCircle className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Rules</span>
        </button>
      }
    >
      {showIntro ? (
        <div className="flex flex-1 items-center py-4">
          <PartyHowToPlay
            gameId="imposter"
            mode="local-intro"
            onContinueLocal={() => setShowIntro(false)}
          />
        </div>
      ) : (
      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center py-4">
        {phase === 'setup' && (
          <div className="rounded-2xl border border-[#C89B3C]/35 bg-[#091428]/90 p-6 space-y-4">
            <h2 className="flex items-center gap-2 font-[var(--font-display)] text-xl font-bold text-[#F0E6D2]">
              <Users className="h-5 w-5 text-[#EF4444]" /> Pass &amp; Play Setup
            </h2>
            <label className="block space-y-1 text-xs">
              <span className="text-[#A09B8C]">Players: {playerCount}</span>
              <input
                type="range"
                min={3}
                max={8}
                value={playerCount}
                onChange={(e) => setPlayerCount(Number(e.target.value))}
                className="w-full accent-[#C89B3C]"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-[#A09B8C]">Imposters</span>
              <select
                value={imposterCount}
                onChange={(e) => setImposterCount(Number(e.target.value))}
                className="w-full rounded-xl border border-white/15 bg-[#010A13] p-2.5 text-sm text-[#F0E6D2]"
              >
                <option value={1}>1 Imposter</option>
                {playerCount >= 5 && <option value={2}>2 Imposters</option>}
              </select>
            </label>
            <label className="flex items-center gap-2 text-xs text-[#C8C3B8]">
              <input
                type="checkbox"
                checked={decoyMode}
                onChange={(e) => setDecoyMode(e.target.checked)}
              />
              Decoy Champion Mode (Imposter gets a similar role champion instead of Blind)
            </label>
            <label className="flex items-center gap-2 text-xs text-[#C8C3B8]">
              <input
                type="checkbox"
                checked={twistRounds}
                onChange={(e) => setTwistRounds(e.target.checked)}
              />
              Rare Twist Rounds (5% Everyone Imposter / 5% No Imposter)
            </label>
            <button
              type="button"
              onClick={startLocalGame}
              className="w-full rounded-xl bg-gradient-to-r from-[#C89B3C] to-[#A67C2E] py-3 text-sm font-extrabold uppercase tracking-wider text-[#010A13]"
            >
              Deal Role Cards
            </button>
          </div>
        )}

        {phase === 'pass' && (
          <div className="rounded-2xl border border-[#C89B3C]/40 bg-[#091428]/95 p-6 text-center">
            <p className="text-xs font-bold uppercase tracking-widest text-[#C89B3C]">
              Player {cursor + 1} of {playerCount}
            </p>
            {!revealedCard ? (
              <div className="mt-5 space-y-4">
                <p className="text-sm text-[#C8C3B8]">
                  Hand the device to <strong className="text-white">Player {cursor + 1}</strong>.
                </p>
                <button
                  type="button"
                  onClick={() => setRevealedCard(true)}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0AC8B9] px-6 py-3 text-sm font-extrabold text-[#010A13]"
                >
                  <Eye className="h-4 w-4" /> Tap to Reveal Role
                </button>
              </div>
            ) : (
              <div className="mt-5 space-y-4">
                {!isCurrentImposter || decoyMode ? (
                  <div className="rounded-xl border border-[#0AC8B9]/40 bg-[#010A13] p-4">
                    <img
                      src={getChampionIconUrl(
                        isCurrentImposter
                          ? (decoyByIdx[cursor] ?? decoyChamp).id
                          : secretChamp.id
                      )}
                      alt="Champion"
                      className="mx-auto h-16 w-16 rounded-xl border-2 border-[#C89B3C]"
                    />
                    <p className="mt-2 font-[var(--font-display)] text-2xl font-bold text-[#F0E6D2]">
                      {isCurrentImposter
                        ? (decoyByIdx[cursor] ?? decoyChamp).name
                        : secretChamp.name}
                    </p>
                  </div>
                ) : (
                  <div className="rounded-xl border border-red-500/50 bg-red-500/15 p-5">
                    <ShieldAlert className="mx-auto h-10 w-10 text-red-400" />
                    <p className="mt-2 font-[var(--font-display)] text-2xl font-bold text-red-200">
                      YOU ARE THE IMPOSTER
                    </p>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setRevealedCard(false);
                    if (cursor + 1 >= playerCount) setPhase('discuss');
                    else setCursor((c) => c + 1);
                  }}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#C89B3C] to-[#A67C2E] py-3 text-sm font-extrabold uppercase tracking-wider text-[#010A13]"
                >
                  <Check className="h-4 w-4" />
                  {cursor + 1 >= playerCount ? 'Hide & Start Discussion' : 'Hide & Pass Device'}
                </button>
              </div>
            )}
          </div>
        )}

        {phase === 'discuss' && (
          <div className="rounded-2xl border border-[#C89B3C]/40 bg-[#091428]/95 p-6 text-center space-y-4">
            <h2 className="font-[var(--font-display)] text-2xl font-bold text-[#F0E6D2]">
              Give Clues &amp; Vote!
            </h2>
            <p className="text-sm text-[#A09B8C]">
              Go around the circle saying 1 word each, then vote on who the Imposter is.
            </p>
            <button
              type="button"
              onClick={() => setPhase('reveal')}
              className="w-full rounded-xl bg-[#EF4444] py-3 text-sm font-extrabold uppercase tracking-wider text-white"
            >
              Reveal Imposter &amp; Champion
            </button>
          </div>
        )}

        {phase === 'reveal' && (
          <div className="overflow-hidden rounded-2xl border border-[#C89B3C]/45 bg-[#091428]/95 text-center">
            <div className="relative h-44 w-full">
              <SplashImage
                champId={secretChamp.id}
                alt={secretChamp.name}
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#091428] via-transparent to-transparent" />
            </div>
            <div className="p-6 space-y-3">
              {localTwist === 'all-imposters' ? (
                <>
                  <p className="text-xs font-bold uppercase tracking-widest text-purple-300">
                    Plot Twist · Chaos Round!
                  </p>
                  <h2 className="font-[var(--font-display)] text-2xl font-extrabold text-[#F0E6D2]">
                    EVERYONE WAS AN IMPOSTER!
                  </h2>
                </>
              ) : localTwist === 'no-imposters' ? (
                <>
                  <p className="text-xs font-bold uppercase tracking-widest text-emerald-400">
                    Plot Twist · Zero Imposters!
                  </p>
                  <h2 className="font-[var(--font-display)] text-2xl font-extrabold text-[#F0E6D2]">
                    NOBODY WAS THE IMPOSTER!
                  </h2>
                  <p className="text-sm font-semibold text-[#C8C3B8]">
                    Champion: {secretChamp.name}
                  </p>
                </>
              ) : (
                <>
                  <p className="text-xs font-bold uppercase tracking-widest text-[#C89B3C]">
                    Secret Champion
                  </p>
                  <h2 className="font-[var(--font-display)] text-3xl font-extrabold text-[#F0E6D2]">
                    {secretChamp.name}
                  </h2>
                  <p className="inline-flex items-center gap-1.5 rounded-full border border-red-500/40 bg-red-500/15 px-3 py-1 text-xs font-bold text-red-200">
                    <Trophy className="h-3.5 w-3.5" />
                    Imposter(s): {Array.from(imposterIdxSet).map((i) => `Player ${i + 1}`).join(', ')}
                  </p>
                </>
              )}
              <button
                type="button"
                onClick={() => setPhase('setup')}
                className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#C89B3C] to-[#A67C2E] py-3 text-sm font-extrabold uppercase tracking-wider text-[#010A13]"
              >
                <RotateCcw className="h-4 w-4" /> Play Another Round
              </button>
            </div>
          </div>
        )}
      </div>
      )}
      {showRulesModal && (
        <PartyHowToPlay
          gameId="imposter"
          mode="modal"
          onCloseModal={() => setShowRulesModal(false)}
        />
      )}
    </GameShell>
  );
}
