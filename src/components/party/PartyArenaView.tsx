import { useState } from 'react';
import {
  AlertTriangle,
  HelpCircle,
  LogOut,
  Plus,
  Smartphone,
  Users,
  Wifi,
} from 'lucide-react';
import { usePartyRoom } from '../../hooks/usePartyRoom';
import { useBackgroundMusic } from '../../lib/bgm';
import { loadPlayerProfile, savePlayerProfile } from '../../lib/storage';
import type { PartyGameId } from '../../types/game';
import { DISCORD_INVITE_URL, DiscordIcon } from '../shared/DiscordIcon';
import { GameShell } from '../shared/GameShell';
import { AvatarPickerGrid } from './AvatarPickerGrid';
import { ChampionImposterGame } from './ChampionImposterGame';
import { HextechWavelengthGame } from './HextechWavelengthGame';
import { PartyHowToPlay } from './PartyHowToPlay';
import { PartyLobbyView } from './PartyLobbyView';
import { RiftSketchGame } from './RiftSketchGame';
import { SpeedBuzzerGame } from './SpeedBuzzerGame';

interface PartyArenaViewProps {
  initialRoomCode?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  musicEnabled: boolean;
  onToggleMusic: () => void;
  onBackToMenu: () => void;
  onLaunchLocal: (game: 'imposter' | 'wavelength') => void;
}

export function PartyArenaView({
  initialRoomCode,
  soundEnabled,
  onToggleSound,
  musicEnabled,
  onToggleMusic,
  onBackToMenu,
  onLaunchLocal,
}: PartyArenaViewProps) {
  const initialProfile = loadPlayerProfile();
  const [nickname, setNickname] = useState(initialProfile.nickname || 'Summoner');
  const [avatarChampId, setAvatarChampId] = useState(initialProfile.avatarChampId);
  const [joinCode, setJoinCode] = useState(initialRoomCode ?? '');
  const [selectedStartGame, setSelectedStartGame] = useState<PartyGameId>('imposter');
  const [showRulesModal, setShowRulesModal] = useState(false);

  const party = usePartyRoom(initialRoomCode);

  const persistProfile = () => {
    savePlayerProfile({ nickname: nickname.trim() || 'Summoner', avatarChampId });
  };

  const handleCreate = () => {
    persistProfile();
    party.createRoom(nickname.trim() || 'Summoner', avatarChampId, selectedStartGame);
  };

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    persistProfile();
    party.joinRoom(joinCode.trim(), nickname.trim() || 'Summoner', avatarChampId);
  };

  const handleExit = () => {
    if (party.roomState) {
      party.leaveRoom();
    }
    onBackToMenu();
  };

  const isHost = Boolean(
    party.roomState && party.myPlayerId && party.roomState.hostId === party.myPlayerId
  );

  const bgmActive = Boolean(party.roomState);
  useBackgroundMusic(bgmActive, musicEnabled);

  return (
    <GameShell
      title="LeagueParty Arena"
      subtitle={
        party.roomState
          ? `Room ${party.roomState.roomCode} · ${party.roomState.players.length} Players`
          : 'Real-time Discord & couch party rooms'
      }
      accentColor="#0AC8B9"
      soundEnabled={soundEnabled}
      onToggleSound={onToggleSound}
      musicEnabled={musicEnabled}
      onToggleMusic={onToggleMusic}
      onBackToMenu={handleExit}
      rightSlot={
        party.roomState && (
          <div className="flex items-center gap-2">
            <span
              className={`hidden items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold sm:inline-flex ${
                party.status === 'connected'
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                  : 'border-amber-500/40 bg-amber-500/15 text-amber-200'
              }`}
            >
              <Wifi className="h-3 w-3" />
              {party.status === 'connected' ? 'Live' : 'Reconnecting'}
            </span>
            <button
              type="button"
              onClick={() => setShowRulesModal(true)}
              className="inline-flex items-center gap-1 rounded-full border border-[#C89B3C]/35 bg-white/5 px-3 py-1 text-xs font-semibold text-[#C89B3C] hover:border-[#C89B3C]"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Rules</span>
            </button>
            {!party.roomState.inLobby && isHost && (
              <button
                type="button"
                onClick={party.returnToLobby}
                className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold text-[#F0E6D2] hover:border-[#C89B3C]"
              >
                Lobby
              </button>
            )}
            <button
              type="button"
              onClick={party.leaveRoom}
              className="inline-flex items-center gap-1 rounded-full border border-red-500/35 bg-red-500/10 px-3 py-1 text-xs font-semibold text-red-200 hover:bg-red-500/20"
            >
              <LogOut className="h-3.5 w-3.5" />
              Leave
            </button>
          </div>
        )
      }
    >
      {/* Idle Watchdog Warning Banner */}
      {party.idleWarningSeconds !== null && (
        <div className="mx-auto mb-4 flex w-full max-w-4xl flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/60 bg-amber-500/15 px-4 py-3 text-xs text-amber-100">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-400" />
            <span>
              Room has been inactive and will close automatically in ~
              {Math.ceil(party.idleWarningSeconds / 60)} minute(s).
            </span>
          </div>
          <button
            type="button"
            onClick={party.sendKeepAlive}
            className="rounded-lg bg-amber-400 px-3.5 py-1.5 font-bold text-[#010A13]"
          >
            Still Playing
          </button>
        </div>
      )}

      {/* Closed / Error Alerts */}
      {party.closedReason && !party.roomState && (
        <div className="mx-auto mb-4 w-full max-w-2xl rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-center text-sm text-amber-200">
          {party.closedReason}
        </div>
      )}
      {party.errorMsg && (
        <div className="mx-auto mb-4 w-full max-w-2xl rounded-xl border border-red-500/40 bg-red-500/15 px-4 py-3 text-center text-sm text-red-200">
          {party.errorMsg}
        </div>
      )}

      {!party.roomState || !party.myPlayerId ? (
        <div className="mx-auto grid w-full max-w-4xl grid-cols-1 gap-5 py-2 md:grid-cols-12">
          {/* Profile Card */}
          <div className="rounded-2xl border border-[#C89B3C]/35 bg-[#091428]/90 p-5 md:col-span-5">
            <h2 className="font-[var(--font-display)] text-lg font-bold text-[#F0E6D2]">
              Your Summoner Profile
            </h2>
            <label className="mt-4 block space-y-1 text-xs">
              <span className="text-[#A09B8C]">Display Name</span>
              <input
                type="text"
                maxLength={18}
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="Summoner"
                className="w-full rounded-xl border border-white/15 bg-[#010A13] px-3.5 py-2.5 text-sm text-[#F0E6D2] focus:border-[#0AC8B9] focus:outline-none"
              />
            </label>

            <div className="mt-4">
              <p className="mb-2 text-xs text-[#A09B8C]">Pick Avatar</p>
              <AvatarPickerGrid
                selectedChampId={avatarChampId}
                onSelect={(id) => {
                  setAvatarChampId(id);
                  savePlayerProfile({
                    nickname: nickname.trim() || 'Summoner',
                    avatarChampId: id,
                  });
                }}
              />
            </div>
          </div>

          {/* Host / Join Controls */}
          <div className="flex flex-col gap-4 md:col-span-7">
            <div className="rounded-2xl border border-[#C89B3C]/35 bg-[#091428]/90 p-5">
              <h2 className="flex items-center gap-2 font-[var(--font-display)] text-lg font-bold text-[#F0E6D2]">
                <Plus className="h-5 w-5 text-[#C89B3C]" /> Host a New Party Room
              </h2>
              <p className="mt-1 text-xs text-[#A09B8C]">
                Create a 4-letter invite code for Champion Imposter, Hextech Wavelength, Speed Buzzer, or Rift Sketch.
              </p>
              <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                <select
                  value={selectedStartGame}
                  onChange={(e) => setSelectedStartGame(e.target.value as PartyGameId)}
                  className="flex-1 rounded-xl border border-white/15 bg-[#010A13] px-3 py-2.5 text-sm text-[#F0E6D2]"
                >
                  <option value="imposter">Champion Imposter</option>
                  <option value="wavelength">Hextech Wavelength</option>
                  <option value="speed-buzzer">Speed Buzzer</option>
                  <option value="rift-sketch">Rift Sketch</option>
                </select>
                <button
                  type="button"
                  disabled={party.status === 'connecting'}
                  onClick={handleCreate}
                  className="rounded-xl bg-gradient-to-r from-[#C89B3C] to-[#A67C2E] px-6 py-2.5 text-sm font-extrabold uppercase tracking-wider text-[#010A13] transition hover:brightness-110 disabled:opacity-50"
                >
                  {party.status === 'connecting' ? 'Creating...' : 'Create Room'}
                </button>
              </div>
            </div>

            <form
              onSubmit={handleJoin}
              className="rounded-2xl border border-[#0AC8B9]/35 bg-[#091428]/90 p-5"
            >
              <h2 className="flex items-center gap-2 font-[var(--font-display)] text-lg font-bold text-[#F0E6D2]">
                <Users className="h-5 w-5 text-[#0AC8B9]" /> Join Existing Room
              </h2>
              <div className="mt-3 flex gap-2.5">
                <input
                  type="text"
                  maxLength={6}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="ABCD"
                  className="w-36 rounded-xl border border-white/15 bg-[#010A13] px-4 py-2.5 text-center font-[var(--font-mono)] text-lg font-extrabold tracking-[0.2em] text-[#0AC8B9] uppercase focus:border-[#0AC8B9] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={party.status === 'connecting' || joinCode.trim().length < 3}
                  className="flex-1 rounded-xl bg-gradient-to-r from-[#0AC8B9] to-[#0891B2] px-5 py-2.5 text-sm font-extrabold uppercase tracking-wider text-[#010A13] transition hover:brightness-110 disabled:opacity-50"
                >
                  Join Room
                </button>
              </div>
            </form>

            {/* Couch Pass-and-Play */}
            <div className="rounded-2xl border border-white/10 bg-[#091428]/70 p-4">
              <p className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#A09B8C]">
                <Smartphone className="h-3.5 w-3.5 text-[#C89B3C]" />
                Same-Room Pass &amp; Play (No Room Needed)
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onLaunchLocal('imposter')}
                  className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-bold text-[#F0E6D2] hover:border-[#C89B3C]"
                >
                  Pass &amp; Play: Imposter
                </button>
                <button
                  type="button"
                  onClick={() => onLaunchLocal('wavelength')}
                  className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-bold text-[#F0E6D2] hover:border-[#0AC8B9]"
                >
                  Pass &amp; Play: Wavelength
                </button>
              </div>
            </div>

            {/* Community LFG */}
            <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-[#5865F2]/35 bg-[#5865F2]/10 p-4 sm:flex-row sm:items-center">
              <div className="flex items-center gap-2.5 text-xs text-[#C8C3B8]">
                <DiscordIcon className="h-4 w-4 shrink-0 text-[#B9C2FF]" />
                <span>Looking for players, bug reports, or new mode ideas?</span>
              </div>
              <a
                href={DISCORD_INVITE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#5865F2]/60 bg-[#5865F2] px-4 py-2 text-xs font-bold text-white transition hover:brightness-110"
              >
                <DiscordIcon className="h-3.5 w-3.5" />
                <span>Join Discord</span>
              </a>
            </div>
          </div>
        </div>
      ) : party.roomState.briefing.active ? (
        <PartyHowToPlay
          gameId={party.roomState.selectedGame}
          mode="online-briefing"
          players={party.roomState.players}
          myPlayerId={party.myPlayerId}
          readyPlayerIds={party.roomState.briefing.readyPlayerIds}
          isHost={isHost}
          onToggleReady={party.toggleBriefingReady}
          onSkip={party.skipBriefing}
        />
      ) : party.roomState.inLobby || !party.roomState.gameView ? (
        <PartyLobbyView
          room={party.roomState}
          myPlayerId={party.myPlayerId}
          onSelectGame={party.selectGame}
          onUpdateSettings={party.updateSettings}
          onUpdateAvatar={(id) => {
            setAvatarChampId(id);
            savePlayerProfile({
              nickname: nickname.trim() || 'Summoner',
              avatarChampId: id,
            });
            party.updateAvatar(id);
          }}
          onStartGame={party.startGame}
          onKickPlayer={party.kickPlayer}
        />
      ) : party.roomState.gameView.kind === 'imposter' ? (
        <ChampionImposterGame
          mode="online"
          view={party.roomState.gameView}
          players={party.roomState.players}
          myPlayerId={party.myPlayerId}
          isHost={isHost}
          soundEnabled={soundEnabled}
          onAction={party.sendGameAction}
          onReturnToLobby={party.returnToLobby}
        />
      ) : party.roomState.gameView.kind === 'wavelength' ? (
        <HextechWavelengthGame
          mode="online"
          view={party.roomState.gameView}
          players={party.roomState.players}
          myPlayerId={party.myPlayerId}
          isHost={isHost}
          soundEnabled={soundEnabled}
          onAction={party.sendGameAction}
          onReturnToLobby={party.returnToLobby}
        />
      ) : party.roomState.gameView.kind === 'speed-buzzer' ? (
        <SpeedBuzzerGame
          view={party.roomState.gameView}
          players={party.roomState.players}
          myPlayerId={party.myPlayerId}
          isHost={isHost}
          soundEnabled={soundEnabled}
          onAction={party.sendGameAction}
          onReturnToLobby={party.returnToLobby}
        />
      ) : (
        <RiftSketchGame
          view={party.roomState.gameView}
          players={party.roomState.players}
          myPlayerId={party.myPlayerId}
          isHost={isHost}
          soundEnabled={soundEnabled}
          onAction={party.sendGameAction}
          onReturnToLobby={party.returnToLobby}
          subscribeCanvasEvents={party.subscribeCanvasEvents}
        />
      )}

      {showRulesModal && party.roomState && (
        <PartyHowToPlay
          gameId={party.roomState.selectedGame}
          mode="modal"
          onCloseModal={() => setShowRulesModal(false)}
        />
      )}
    </GameShell>
  );
}
