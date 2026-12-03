import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Flame, RotateCcw, X } from 'lucide-react';
import { CHAMPIONS, loadChampionDetails, loadSkins } from '../../lib/datasets';
import {
  createAbilityImposterQuestion,
  createSkinlineImposterQuestion,
  type ImposterKitMode,
  type ImposterKitQuestion,
} from '../../lib/games/imposterKit';
import { createRng, generateShortSeed } from '../../lib/rng';
import { playClickSound, playCorrectSound, playWrongSound } from '../../lib/sound';
import type { ChampionDetailRecord, SkinRecord } from '../../types/game';
import { GameShell } from '../shared/GameShell';
import { SplashImage } from '../SplashImage';

interface ImposterKitGameProps {
  bestScore: number;
  seed?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onScoreUpdate: (score: number) => void;
  onBackToMenu: () => void;
}

export function ImposterKitGame({
  bestScore,
  seed,
  soundEnabled,
  onToggleSound,
  onScoreUpdate,
  onBackToMenu,
}: ImposterKitGameProps) {
  const [details, setDetails] = useState<Record<string, ChampionDetailRecord> | null>(null);
  const [skins, setSkins] = useState<SkinRecord[] | null>(null);
  const [mode, setMode] = useState<ImposterKitMode>('mixed');
  const [hardMode, setHardMode] = useState(true);
  const [streak, setStreak] = useState(0);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [question, setQuestion] = useState<ImposterKitQuestion | null>(null);
  const [activeSeed, setActiveSeed] = useState(() => seed || generateShortSeed());
  const [seedCopied, setSeedCopied] = useState(false);

  const usedChampsRef = useRef<Set<string>>(new Set());
  const usedSetsRef = useRef<Set<string>>(new Set());
  const rngRef = useRef<() => number>(createRng(`imposter-kit:${activeSeed}`));

  const buildNext = useCallback(
    (
      nextMode: ImposterKitMode,
      d: Record<string, ChampionDetailRecord>,
      s: SkinRecord[]
    ): ImposterKitQuestion => {
      const sub =
        nextMode === 'mixed'
          ? rngRef.current() < 0.5
            ? 'ability'
            : 'skinline'
          : nextMode;

      if (sub === 'ability') {
        const q = createAbilityImposterQuestion(
          CHAMPIONS,
          d,
          usedChampsRef.current,
          rngRef.current
        );
        const majorityOwner = q.items.find((it) => !it.isImposter)?.ownerChampId;
        if (majorityOwner) usedChampsRef.current.add(majorityOwner);
        return q;
      }

      const q = createSkinlineImposterQuestion(s, usedSetsRef.current, rngRef.current);
      usedSetsRef.current.add(q.groupLabel);
      return q;
    },
    []
  );

  useEffect(() => {
    let cancelled = false;
    void Promise.all([loadChampionDetails(), loadSkins()]).then(([d, s]) => {
      if (cancelled) return;
      setDetails(d);
      setSkins(s);
      setQuestion(buildNext('mixed', d, s));
    });
    return () => {
      cancelled = true;
    };
  }, [buildNext]);

  const handleModeChange = (nextMode: ImposterKitMode) => {
    if (!details || !skins || nextMode === mode) return;
    playClickSound(soundEnabled);
    setMode(nextMode);
    setStreak(0);
    setPickedId(null);
    setQuestion(buildNext(nextMode, details, skins));
  };

  const handlePick = (itemId: string) => {
    if (!question || pickedId !== null) return;
    setPickedId(itemId);
    const chosen = question.items.find((i) => i.id === itemId);
    if (chosen?.isImposter) {
      const next = streak + 1;
      setStreak(next);
      onScoreUpdate(next);
      playCorrectSound(next, soundEnabled);
    } else {
      playWrongSound(soundEnabled);
    }
  };

  const handleNextRound = () => {
    if (!details || !skins || !question) return;
    playClickSound(soundEnabled);
    const won = question.items.find((i) => i.id === pickedId)?.isImposter;
    if (!won) {
      setStreak(0);
      const freshSeed = generateShortSeed();
      setActiveSeed(freshSeed);
      rngRef.current = createRng(`imposter-kit:${freshSeed}`);
      usedChampsRef.current = new Set();
      usedSetsRef.current = new Set();
    }
    setPickedId(null);
    setQuestion(buildNext(mode, details, skins));
  };

  const handleShareSeed = () => {
    const url = `${window.location.origin}${window.location.pathname}#game/imposter-kit?seed=${activeSeed}`;
    void navigator.clipboard?.writeText(url);
    setSeedCopied(true);
    window.setTimeout(() => setSeedCopied(false), 1800);
  };

  const wonRound =
    pickedId !== null && question?.items.find((i) => i.id === pickedId)?.isImposter;

  return (
    <GameShell
      title="Imposter Kit"
      subtitle="Spot the ability or skin that doesn't belong"
      accentColor="#EF4444"
      streak={streak}
      best={Math.max(bestScore, streak)}
      soundEnabled={soundEnabled}
      onToggleSound={onToggleSound}
      onBackToMenu={onBackToMenu}
      onShareSeed={handleShareSeed}
      seedCopied={seedCopied}
      centerSlot={
        <div className="flex flex-wrap items-center justify-center gap-2">
          <div className="inline-flex rounded-full border border-white/15 bg-[#091428] p-0.5 text-xs">
            {(
              [
                ['mixed', 'Mixed'],
                ['ability', 'Abilities'],
                ['skinline', 'Skinlines'],
              ] as [ImposterKitMode, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => handleModeChange(id)}
                className={`rounded-full px-3.5 py-1 font-semibold transition ${
                  mode === id
                    ? 'bg-[#EF4444] text-white'
                    : 'text-[#A09B8C] hover:text-[#F0E6D2]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="inline-flex rounded-full border border-white/15 bg-[#091428] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => {
                playClickSound(soundEnabled);
                setHardMode(false);
              }}
              className={`rounded-full px-3 py-1 font-semibold transition ${
                !hardMode
                  ? 'bg-[#0AC8B9] text-[#010A13]'
                  : 'text-[#A09B8C] hover:text-[#F0E6D2]'
              }`}
            >
              Normal
            </button>
            <button
              type="button"
              onClick={() => {
                playClickSound(soundEnabled);
                setHardMode(true);
              }}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-semibold transition ${
                hardMode
                  ? 'bg-[#EF4444] text-white'
                  : 'text-[#A09B8C] hover:text-[#F0E6D2]'
              }`}
            >
              <Flame className="h-3 w-3" />
              Hard Mode
            </button>
          </div>
        </div>
      }
    >
      {!question ? (
        <div className="flex flex-1 items-center justify-center">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#EF4444]/30 border-t-[#EF4444]" />
        </div>
      ) : (
        <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center gap-5 py-2">
          <div className="rounded-2xl border border-[#C89B3C]/30 bg-[#091428]/85 p-5 text-center shadow-[0_18px_50px_rgba(0,0,0,0.6)] sm:p-6">
            <div className="flex flex-wrap items-center justify-center gap-2">
              <span className="inline-block rounded-full border border-[#EF4444]/40 bg-[#EF4444]/10 px-3 py-0.5 text-[11px] font-bold uppercase tracking-widest text-[#EF4444]">
                {question.mode === 'ability' ? 'Ability Kit Mode' : 'Skinline Mode'}
              </span>
              {hardMode && (
                <span className="inline-block rounded-full border border-white/15 bg-white/5 px-3 py-0.5 font-[var(--font-mono)] text-[11px] font-bold uppercase tracking-wider text-[#A09B8C]">
                  Hard Mode · Grayscale
                </span>
              )}
            </div>
            <h2 className="mt-2 font-[var(--font-display)] text-lg font-bold text-[#F0E6D2] sm:text-2xl">
              {question.promptTitle}
            </h2>

            {question.mode === 'ability' ? (
              <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
                {question.items.map((item) => {
                  const isPicked = pickedId === item.id;
                  const revealed = pickedId !== null;
                  let borderCls =
                    'border-[#C89B3C]/30 bg-[#010A13]/85 hover:-translate-y-1 hover:border-[#C89B3C]';
                  if (revealed) {
                    if (item.isImposter) {
                      borderCls = 'border-emerald-400 bg-emerald-500/20';
                    } else if (isPicked) {
                      borderCls = 'border-red-400 bg-red-500/20';
                    } else {
                      borderCls = 'border-white/10 bg-[#010A13]/60 opacity-75';
                    }
                  }

                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={revealed}
                      onClick={() => handlePick(item.id)}
                      className={`group flex flex-col items-center rounded-2xl border p-3.5 transition-all ${borderCls}`}
                    >
                      <div className="relative h-20 w-20 overflow-hidden rounded-xl border border-[#C89B3C]/50">
                        <img
                          src={item.iconUrl}
                          alt="Ability"
                          className="h-full w-full object-cover transition-all duration-500 group-hover:scale-105"
                          style={
                            hardMode && !revealed
                              ? { filter: 'grayscale(100%) contrast(1.12)' }
                              : undefined
                          }
                        />
                        {revealed && item.isImposter && (
                          <div className="absolute inset-0 flex items-center justify-center bg-emerald-500/35">
                            <Check className="h-8 w-8 text-white" />
                          </div>
                        )}
                        {revealed && isPicked && !item.isImposter && (
                          <div className="absolute inset-0 flex items-center justify-center bg-red-500/35">
                            <X className="h-8 w-8 text-white" />
                          </div>
                        )}
                      </div>
                      {revealed ? (
                        <div className="mt-2.5 text-center">
                          <p className="text-xs font-bold text-[#F0E6D2]">
                            {item.ownerName} ({item.setOrSlot})
                          </p>
                          <p className="line-clamp-1 text-[11px] text-[#A09B8C]">
                            {item.label}
                          </p>
                        </div>
                      ) : (
                        <span className="mt-2.5 text-xs font-semibold text-[#A09B8C]">
                          Select
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                {question.items.map((item) => {
                  const isPicked = pickedId === item.id;
                  const revealed = pickedId !== null;
                  let borderCls =
                    'border-[#C89B3C]/30 hover:-translate-y-1 hover:border-[#C89B3C]';
                  if (revealed) {
                    if (item.isImposter) borderCls = 'border-emerald-400 ring-2 ring-emerald-400/50';
                    else if (isPicked) borderCls = 'border-red-400 ring-2 ring-red-400/50';
                    else borderCls = 'border-white/10 opacity-75';
                  }

                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={revealed}
                      onClick={() => handlePick(item.id)}
                      className={`group relative overflow-hidden rounded-2xl border bg-[#010A13] text-left transition-all ${borderCls}`}
                    >
                      <div
                        className="aspect-[4/5] w-full overflow-hidden transition-all duration-500"
                        style={
                          hardMode && !revealed
                            ? { filter: 'grayscale(100%) contrast(1.12)' }
                            : undefined
                        }
                      >
                        <SplashImage
                          champId={item.ownerChampId}
                          skinNum={item.skinNum ?? 0}
                          alt="Skin Card"
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-108"
                        />
                      </div>
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#010A13] via-[#010A13]/85 to-transparent p-3 pt-8">
                        {revealed ? (
                          <>
                            <span
                              className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                item.isImposter
                                  ? 'bg-emerald-500/25 text-emerald-300'
                                  : 'bg-white/10 text-[#C8C3B8]'
                              }`}
                            >
                              {item.setOrSlot}
                            </span>
                            <p className="mt-1 truncate text-xs font-bold text-[#F0E6D2]">
                              {item.label}
                            </p>
                          </>
                        ) : (
                          <p className="text-center text-xs font-bold uppercase tracking-wider text-[#C89B3C]">
                            Spot Imposter
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {pickedId !== null && (
              <div className="mt-6 flex flex-col items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#010A13]/75 p-4 sm:flex-row">
                <div className="text-left">
                  <p
                    className={`text-xs font-bold uppercase tracking-widest ${
                      wonRound ? 'text-emerald-400' : 'text-red-400'
                    }`}
                  >
                    {wonRound ? 'Imposter Caught!' : 'Wrong Pick!'}
                  </p>
                  <p className="text-sm text-[#C8C3B8]">
                    Group: <strong className="text-[#F0E6D2]">{question.groupLabel}</strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleNextRound}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#C89B3C] to-[#A67C2E] px-5 py-2.5 text-sm font-extrabold uppercase tracking-wider text-[#010A13]"
                >
                  {wonRound ? (
                    <>
                      Next Round <ArrowRight className="h-4 w-4" />
                    </>
                  ) : (
                    <>
                      <RotateCcw className="h-4 w-4" /> Try Again
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </GameShell>
  );
}
