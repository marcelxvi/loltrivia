import { useState } from 'react';
import { Check, Copy, Crown, Pencil, Play, UserMinus, Users } from 'lucide-react';
import { getChampionIconUrl } from '../../lib/ddragon';
import { PARTY_GAMES } from '../../lib/hubCatalog';
import type { RoomSettings, SanitizedRoomState } from '../../shared/partyProtocol';
import type { PartyGameId } from '../../types/game';
import { DISCORD_INVITE_URL, DiscordIcon } from '../shared/DiscordIcon';
import { AvatarPickerGrid } from './AvatarPickerGrid';

interface PartyLobbyViewProps {
  room: SanitizedRoomState;
  myPlayerId: string;
  onSelectGame: (gameId: PartyGameId) => void;
  onUpdateSettings: (settings: Partial<RoomSettings>) => void;
  onUpdateAvatar: (champId: string) => void;
  onStartGame: () => void;
  onKickPlayer: (targetId: string) => void;
}

export function PartyLobbyView({
  room,
  myPlayerId,
  onSelectGame,
  onUpdateSettings,
  onUpdateAvatar,
  onStartGame,
  onKickPlayer,
}: PartyLobbyViewProps) {
  const [copied, setCopied] = useState(false);
  const [editingAvatar, setEditingAvatar] = useState(false);
  const isHost = room.hostId === myPlayerId;
  const me = room.players.find((p) => p.id === myPlayerId);
  const activeGameMeta =
    PARTY_GAMES.find((g) => g.id === room.selectedGame) ?? PARTY_GAMES[0];

  const handleCopyInvite = () => {
    const url = `${window.location.origin}${window.location.pathname}#party/${room.roomCode}`;
    void navigator.clipboard?.writeText(url);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="mx-auto grid w-full max-w-5xl grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Left Column: Invite & Player Roster */}
      <div className="space-y-4 lg:col-span-5">
        <div className="rounded-2xl border border-[#C89B3C]/40 bg-[#091428]/90 p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#A09B8C]">
                Room Code
              </p>
              <p className="font-[var(--font-mono)] text-3xl font-extrabold tracking-[0.22em] text-[#C89B3C]">
                {room.roomCode}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyInvite}
              className="inline-flex items-center gap-2 rounded-xl border border-[#0AC8B9]/50 bg-[#0AC8B9]/15 px-4 py-2.5 text-xs font-bold text-[#0AC8B9] transition hover:bg-[#0AC8B9]/25"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? 'Link Copied!' : 'Copy Invite Link'}
            </button>
          </div>
          <p className="mt-2 text-xs text-[#A09B8C]">
            Share this link or code with up to 8 friends on Discord.
          </p>
          <a
            href={DISCORD_INVITE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#B9C2FF] underline decoration-[#5865F2]/50 underline-offset-2 transition hover:text-white"
          >
            <DiscordIcon className="h-3.5 w-3.5" />
            <span>Need players? Find a group on our Discord</span>
          </a>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#091428]/85 p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-[#F0E6D2]">
              <Users className="h-4 w-4 text-[#C89B3C]" />
              Summoners ({room.players.length}/8)
            </h2>
          </div>
          <ul className="space-y-2">
            {room.players.map((p) => {
              const isMe = p.id === myPlayerId;
              return (
                <li
                  key={p.id}
                  className={`flex items-center justify-between rounded-xl border px-3 py-2 ${
                    isMe
                      ? 'border-[#0AC8B9]/40 bg-[#0AC8B9]/10'
                      : 'border-white/10 bg-[#010A13]/70'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    {isMe ? (
                      <button
                        type="button"
                        onClick={() => setEditingAvatar((v) => !v)}
                        title="Change your avatar"
                        className="group relative shrink-0 overflow-hidden rounded-lg border border-[#0AC8B9]/60"
                      >
                        <img
                          src={getChampionIconUrl(p.avatarChampId)}
                          alt={p.avatarChampId}
                          className="h-9 w-9 object-cover transition group-hover:brightness-75"
                        />
                      </button>
                    ) : (
                      <img
                        src={getChampionIconUrl(p.avatarChampId)}
                        alt={p.avatarChampId}
                        className="h-9 w-9 shrink-0 rounded-lg border border-[#C89B3C]/40 object-cover"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 truncate text-sm font-bold text-[#F0E6D2]">
                        {p.nickname}
                        {p.isHost && <Crown className="h-3.5 w-3.5 text-[#C89B3C]" />}
                        {isMe && (
                          <span className="text-[10px] font-semibold uppercase text-[#0AC8B9]">
                            (You)
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-[#A09B8C]">
                        {p.connected ? 'Online' : 'Reconnecting...'}
                      </p>
                    </div>
                  </div>
                  {isMe && (
                    <button
                      type="button"
                      onClick={() => setEditingAvatar((v) => !v)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#0AC8B9]/40 bg-[#010A13]/70 px-2.5 py-1 text-[11px] font-semibold text-[#0AC8B9] hover:bg-[#0AC8B9]/15"
                    >
                      <Pencil className="h-3 w-3" />
                      {editingAvatar ? 'Close' : 'Avatar'}
                    </button>
                  )}
                  {isHost && !isMe && (
                    <button
                      type="button"
                      onClick={() => onKickPlayer(p.id)}
                      title="Remove player"
                      className="rounded-lg p-1.5 text-[#A09B8C] hover:bg-red-500/20 hover:text-red-300"
                    >
                      <UserMinus className="h-4 w-4" />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>

          {editingAvatar && me && (
            <div className="mt-3 rounded-xl border border-[#0AC8B9]/35 bg-[#010A13]/80 p-3">
              <AvatarPickerGrid
                compact
                selectedChampId={me.avatarChampId}
                onSelect={(champId) => {
                  onUpdateAvatar(champId);
                  setEditingAvatar(false);
                }}
              />
            </div>
          )}
        </div>
      </div>

      {/* Right Column: Game Picker & Settings */}
      <div className="flex flex-col gap-4 lg:col-span-7">
        <div className="rounded-2xl border border-[#C89B3C]/30 bg-[#091428]/90 p-5">
          <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-[#C89B3C]">
            Select Party Mini-Game
          </h2>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {PARTY_GAMES.map((game) => {
              const selected = room.selectedGame === game.id;
              return (
                <button
                  key={game.id}
                  type="button"
                  disabled={!isHost}
                  onClick={() => onSelectGame(game.id)}
                  className={`rounded-xl border p-3.5 text-left transition ${
                    selected
                      ? 'border-[#0AC8B9] bg-[#0AC8B9]/15 shadow-[0_0_24px_rgba(10,200,185,0.16)]'
                      : 'border-white/10 bg-[#010A13]/70 hover:border-[#C89B3C]/50'
                  } disabled:cursor-default`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-[var(--font-display)] text-sm font-bold text-[#F0E6D2]">
                      {game.name}
                    </span>
                    <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-[#C8C3B8]">
                      {game.playerCount}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#A09B8C]">{game.tagline}</p>
                </button>
              );
            })}
          </div>

          {/* Per-Game Settings */}
          <div className="mt-5 rounded-xl border border-white/10 bg-[#010A13]/70 p-4">
            <p className="mb-3 text-xs font-bold uppercase tracking-wider text-[#F0E6D2]">
              {activeGameMeta.name} Settings
            </p>

            {room.selectedGame === 'imposter' && (
              <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                <label className="space-y-1">
                  <span className="text-[#A09B8C]">Mode</span>
                  <select
                    disabled={!isHost}
                    value={room.settings.imposterMode}
                    onChange={(e) =>
                      onUpdateSettings({
                        imposterMode: e.target.value as 'blind' | 'decoy',
                      })
                    }
                    className="w-full rounded-lg border border-white/15 bg-[#091428] p-2 text-[#F0E6D2]"
                  >
                    <option value="blind">Blind Imposter</option>
                    <option value="decoy">Decoy Champ</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[#A09B8C]">Imposters</span>
                  <select
                    disabled={!isHost}
                    value={room.settings.imposterCount}
                    onChange={(e) =>
                      onUpdateSettings({
                        imposterCount: Number(e.target.value) as 1 | 2,
                      })
                    }
                    className="w-full rounded-lg border border-white/15 bg-[#091428] p-2 text-[#F0E6D2]"
                  >
                    <option value={1}>1 Imposter</option>
                    <option value={2}>2 (5+ players)</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[#A09B8C]">Clue Rounds</span>
                  <select
                    disabled={!isHost}
                    value={room.settings.imposterClueRounds}
                    onChange={(e) =>
                      onUpdateSettings({
                        imposterClueRounds: Number(e.target.value) as 1 | 2 | 3,
                      })
                    }
                    className="w-full rounded-lg border border-white/15 bg-[#091428] p-2 text-[#F0E6D2]"
                  >
                    <option value={1}>1 Round</option>
                    <option value={2}>2 Rounds</option>
                    <option value={3}>3 Rounds</option>
                  </select>
                </label>
                <label className="flex items-center gap-2 pt-4">
                  <input
                    type="checkbox"
                    disabled={!isHost}
                    checked={room.settings.imposterAllowLastGuess}
                    onChange={(e) =>
                      onUpdateSettings({
                        imposterAllowLastGuess: e.target.checked,
                      })
                    }
                  />
                  <span className="text-[#C8C3B8]">Last-Guess Save</span>
                </label>
                <label className="col-span-2 flex items-center gap-2 sm:col-span-4">
                  <input
                    type="checkbox"
                    disabled={!isHost}
                    checked={room.settings.imposterTwistRounds}
                    onChange={(e) =>
                      onUpdateSettings({
                        imposterTwistRounds: e.target.checked,
                      })
                    }
                  />
                  <span className="text-[#C8C3B8]">
                    Rare Twist Rounds (5% Everyone Imposter / 5% No Imposter)
                  </span>
                </label>
              </div>
            )}

            {room.selectedGame === 'wavelength' && (
              <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
                <label className="space-y-1">
                  <span className="text-[#A09B8C]">Scoring Mode</span>
                  <select
                    disabled={!isHost}
                    value={room.settings.wavelengthMode}
                    onChange={(e) =>
                      onUpdateSettings({
                        wavelengthMode: e.target.value as 'coop' | 'competitive',
                      })
                    }
                    className="w-full rounded-lg border border-white/15 bg-[#091428] p-2 text-[#F0E6D2]"
                  >
                    <option value="coop">Co-op Shared Dial</option>
                    <option value="competitive">Competitive Free-for-All</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[#A09B8C]">Rounds</span>
                  <select
                    disabled={!isHost}
                    value={room.settings.wavelengthRounds}
                    onChange={(e) =>
                      onUpdateSettings({ wavelengthRounds: Number(e.target.value) })
                    }
                    className="w-full rounded-lg border border-white/15 bg-[#091428] p-2 text-[#F0E6D2]"
                  >
                    {[3, 5, 7, 10].map((n) => (
                      <option key={n} value={n}>
                        {n} Rounds
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[#A09B8C]">Prompt Pack</span>
                  <select
                    disabled={!isHost}
                    value={room.settings.wavelengthCategory}
                    onChange={(e) =>
                      onUpdateSettings({
                        wavelengthCategory: e.target.value as RoomSettings['wavelengthCategory'],
                      })
                    }
                    className="w-full rounded-lg border border-white/15 bg-[#091428] p-2 text-[#F0E6D2]"
                  >
                    <option value="all">All Prompts</option>
                    <option value="gameplay">Gameplay & Meta</option>
                    <option value="community">Community & Memes</option>
                    <option value="lore">Lore & Vibes</option>
                  </select>
                </label>
              </div>
            )}

            {room.selectedGame === 'speed-buzzer' && (
              <div className="grid grid-cols-2 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="text-[#A09B8C]">Rounds</span>
                  <select
                    disabled={!isHost}
                    value={room.settings.buzzerRounds}
                    onChange={(e) =>
                      onUpdateSettings({ buzzerRounds: Number(e.target.value) })
                    }
                    className="w-full rounded-lg border border-white/15 bg-[#091428] p-2 text-[#F0E6D2]"
                  >
                    {[5, 8, 10, 15].map((n) => (
                      <option key={n} value={n}>
                        {n} Champions
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[#A09B8C]">Clue Speed</span>
                  <select
                    disabled={!isHost}
                    value={room.settings.buzzerStageIntervalSec}
                    onChange={(e) =>
                      onUpdateSettings({
                        buzzerStageIntervalSec: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-lg border border-white/15 bg-[#091428] p-2 text-[#F0E6D2]"
                  >
                    <option value={4}>Fast (4s / clue)</option>
                    <option value={5}>Standard (5s / clue)</option>
                    <option value={7}>Chill (7s / clue)</option>
                  </select>
                </label>
              </div>
            )}

            {room.selectedGame === 'rift-sketch' && (
              <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
                <label className="space-y-1">
                  <span className="text-[#A09B8C]">Word Bank</span>
                  <select
                    disabled={!isHost}
                    value={room.settings.sketchWordBank}
                    onChange={(e) =>
                      onUpdateSettings({
                        sketchWordBank: e.target.value as RoomSettings['sketchWordBank'],
                      })
                    }
                    className="w-full rounded-lg border border-white/15 bg-[#091428] p-2 text-[#F0E6D2]"
                  >
                    <option value="mixed">Champions + Items</option>
                    <option value="champions">Champions Only</option>
                    <option value="items">Items Only</option>
                    <option value="abilities">Ability Names</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[#A09B8C]">Draw Time</span>
                  <select
                    disabled={!isHost}
                    value={room.settings.sketchDrawTimeSec}
                    onChange={(e) =>
                      onUpdateSettings({
                        sketchDrawTimeSec: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-lg border border-white/15 bg-[#091428] p-2 text-[#F0E6D2]"
                  >
                    <option value={45}>45 Seconds</option>
                    <option value={60}>60 Seconds</option>
                    <option value={75}>75 Seconds</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[#A09B8C]">Rounds</span>
                  <select
                    disabled={!isHost}
                    value={room.settings.sketchRounds}
                    onChange={(e) =>
                      onUpdateSettings({ sketchRounds: Number(e.target.value) })
                    }
                    className="w-full rounded-lg border border-white/15 bg-[#091428] p-2 text-[#F0E6D2]"
                  >
                    <option value={1}>1 Cycle</option>
                    <option value={2}>2 Cycles</option>
                    <option value={3}>3 Cycles</option>
                  </select>
                </label>
              </div>
            )}
          </div>

          <div className="mt-5 space-y-3">
            <label className="flex items-center gap-2 text-xs text-[#C8C3B8]">
              <input
                type="checkbox"
                disabled={!isHost}
                checked={room.settings.showBriefing}
                onChange={(e) =>
                  onUpdateSettings({ showBriefing: e.target.checked })
                }
              />
              <span>Show interactive &ldquo;How It&apos;s Played&rdquo; guide before starting</span>
            </label>

            {isHost ? (
              <button
                type="button"
                disabled={room.players.length < 2}
                onClick={onStartGame}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#C89B3C] to-[#A67C2E] px-6 py-3.5 text-sm font-extrabold uppercase tracking-wider text-[#010A13] shadow-[0_0_28px_rgba(200,155,60,0.3)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Play className="h-4 w-4" />
                {room.players.length < 2
                  ? 'Waiting for at least 2 players...'
                  : `Start ${activeGameMeta.name}`}
              </button>
            ) : (
              <div className="rounded-xl border border-white/10 bg-[#010A13]/60 py-3 text-center text-xs font-semibold text-[#A09B8C]">
                Waiting for host to launch <strong className="text-[#F0E6D2]">{activeGameMeta.name}</strong>...
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
