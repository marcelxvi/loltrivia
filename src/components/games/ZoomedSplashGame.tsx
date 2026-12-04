import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, Eye, Flag, HelpCircle, RotateCcw, X } from 'lucide-react';
import { CHAMPIONS, loadSkins } from '../../lib/datasets';
import {
  ZOOM_SCALES,
  createZoomQuestion,
  type ZoomMode,
  type ZoomQuestion,
} from '../../lib/games/zoom';
import { createRng, generateShortSeed } from '../../lib/rng';
import { playClickSound, playCorrectSound, playWrongSound } from '../../lib/sound';
import type { ChampionRecord, SkinRecord } from '../../types/game';
import { ChampionPicker } from '../shared/ChampionPicker';
import { GameShell } from '../shared/GameShell';
import { SplashImage } from '../SplashImage';

interface ZoomedSplashGameProps {
  bestScore: number;
  seed?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onScoreUpdate: (score: number) => void;
  onBackToMenu: () => void;
}

export function ZoomedSplashGame({
  bestScore,
  seed,
  soundEnabled,
  onToggleSound,
  onScoreUpdate,
  onBackToMenu,
}: ZoomedSplashGameProps) {
  const [mode, setMode] = useState<ZoomMode>('champions');
  const [skins, setSkins] = useState<SkinRecord[]>([]);
  const [streak, setStreak] = useState(0);
  const [guesses, setGuesses] = useState<ChampionRecord[]>([]);
  const [status, setStatus] = useState<'playing' | 'won' | 'lost'>('playing');
  const [revealedHints, setRevealedHints] = useState<{
    role: boolean;
    region: boolean;
    year: boolean;
  }>({ role: false, region: false, year: false });
  const [activeSeed, setActiveSeed] = useState(() => seed || generateShortSeed());
  const [seedCopied, setSeedCopied] = useState(false);

  const usedIdsRef = useRef<Set<string>>(new Set());
  const rngRef = useRef<() => number>(createRng(`zoom:${activeSeed}`));
  const [question, setQuestion] = useState<ZoomQuestion>(() => {
    const q = createZoomQuestion('champions', CHAMPIONS, [], usedIdsRef.current, rngRef.current);
    usedIdsRef.current.add(q.id);
    return q;
  });

  useEffect(() => {
    void loadSkins().then((loaded) => setSkins(loaded));
  }, []);

  const disabledIds = useMemo(() => new Set(guesses.map((g) => g.id)), [guesses]);

  const startRound = useCallback(
    (nextMode: ZoomMode, resetStreak: boolean) => {
      playClickSound(soundEnabled);
      if (resetStreak) {
        setStreak(0);
        const freshSeed = generateShortSeed();
        setActiveSeed(freshSeed);
        usedIdsRef.current = new Set();
        rngRef.current = createRng(`zoom:${freshSeed}`);
      }
      const q = createZoomQuestion(
        nextMode,
        CHAMPIONS,
        skins,
        usedIdsRef.current,
        rngRef.current
      );
      usedIdsRef.current.add(q.id);
      setQuestion(q);
      setGuesses([]);
      setStatus('playing');
      setRevealedHints({ role: false, region: false, year: false });
    },
    [skins, soundEnabled]
  );

  const handleModeChange = (nextMode: ZoomMode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    startRound(nextMode, true);
  };

  const handleGuess = (champ: ChampionRecord) => {
    if (status !== 'playing') return;
    const nextGuesses = [champ, ...guesses];
    setGuesses(nextGuesses);

    if (champ.id === question.champ.id) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setStatus('won');
      onScoreUpdate(nextStreak);
      playCorrectSound(nextStreak, soundEnabled);
    } else {
      playWrongSound(soundEnabled);
    }
  };

  const handleGiveUp = () => {
    if (status !== 'playing') return;
    setStatus('lost');
    playWrongSound(soundEnabled);
  };

  const misses = status === 'won' ? guesses.length - 1 : guesses.length;
  const zoomScale =
    status === 'playing'
      ? ZOOM_SCALES[Math.min(misses, ZOOM_SCALES.length - 1)]
      : 1.0;

  const handleShareSeed = () => {
    const url = `${window.location.origin}${window.location.pathname}#game/zoom?seed=${activeSeed}`;
    void navigator.clipboard?.writeText(url);
    setSeedCopied(true);
    window.setTimeout(() => setSeedCopied(false), 1800);
  };

  return (
    <GameShell
      title="Zoomed Splash Crop"
      subtitle="Each wrong guess zooms out further"
      accentColor="#C89B3C"
      streak={streak}
      best={Math.max(bestScore, streak)}
      soundEnabled={soundEnabled}
      onToggleSound={onToggleSound}
      onBackToMenu={onBackToMenu}
      onShareSeed={handleShareSeed}
      seedCopied={seedCopied}
      centerSlot={
        <div className="inline-flex rounded-full border border-white/15 bg-[#091428] p-0.5 text-xs">
          {(['champions', 'skins'] as ZoomMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => handleModeChange(m)}
              className={`rounded-full px-3.5 py-1 font-semibold capitalize transition ${
                mode === m
                  ? 'bg-[#C89B3C] text-[#010A13]'
                  : 'text-[#A09B8C] hover:text-[#F0E6D2]'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      }
    >
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 pt-2 pb-24">
        <div className="rounded-2xl border border-[#C89B3C]/35 bg-[#091428]/90 shadow-[0_18px_50px_rgba(0,0,0,0.65)]">
          {/* Cropped Splash Viewport */}
          <div className="relative aspect-[16/10] w-full overflow-hidden rounded-t-[15px] bg-[#010A13]">
            <div
              className="h-full w-full transition-transform duration-700 ease-out"
              style={{
                transformOrigin: `${question.focalX}% ${question.focalY}%`,
                transform: `scale(${zoomScale})`,
              }}
            >
              <SplashImage
                key={question.id}
                champId={question.champ.id}
                skinNum={question.skinNum}
                alt="Mystery Splash"
                className="h-full w-full object-cover"
              />
            </div>

            <div className="pointer-events-none absolute top-3 left-3 flex items-center gap-2 rounded-full border border-white/15 bg-[#010A13]/85 px-3 py-1 font-[var(--font-mono)] text-xs font-bold text-[#F0E6D2]">
              <Eye className="h-3.5 w-3.5 text-[#C89B3C]" />
              {zoomScale.toFixed(1)}× Zoom
            </div>

            <div className="pointer-events-none absolute top-3 right-3 rounded-full border border-white/15 bg-[#010A13]/85 px-3 py-1 text-xs font-semibold text-[#A09B8C]">
              Guesses: {misses}
            </div>
          </div>

          <div className="p-5">
            {/* Delayed Click-to-Reveal Hints */}
            {misses >= 3 && status === 'playing' && (
              <div className="mb-3 flex flex-wrap gap-2 text-xs">
                {revealedHints.role ? (
                  <span className="rounded-full border border-[#0AC8B9]/40 bg-[#0AC8B9]/10 px-3 py-1 font-semibold text-[#0AC8B9]">
                    Role: {question.champ.positions.join(' / ')}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      playClickSound(soundEnabled);
                      setRevealedHints((h) => ({ ...h, role: true }));
                    }}
                    className="inline-flex items-center gap-1 rounded-full border border-[#0AC8B9]/40 bg-[#0AC8B9]/10 px-3 py-1 font-semibold text-[#0AC8B9] hover:bg-[#0AC8B9]/20"
                  >
                    <HelpCircle className="h-3.5 w-3.5" />
                    Reveal Role
                  </button>
                )}

                {misses >= 5 &&
                  (revealedHints.region ? (
                    <span className="rounded-full border border-[#C89B3C]/40 bg-[#C89B3C]/10 px-3 py-1 font-semibold text-[#F0E6D2]">
                      Region: {question.champ.region}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        playClickSound(soundEnabled);
                        setRevealedHints((h) => ({ ...h, region: true }));
                      }}
                      className="inline-flex items-center gap-1 rounded-full border border-[#C89B3C]/40 bg-[#C89B3C]/10 px-3 py-1 font-semibold text-[#C89B3C] hover:bg-[#C89B3C]/20"
                    >
                      <HelpCircle className="h-3.5 w-3.5" />
                      Reveal Region
                    </button>
                  ))}

                {misses >= 7 &&
                  (revealedHints.year ? (
                    <span className="rounded-full border border-white/20 bg-white/5 px-3 py-1 text-[#C8C3B8]">
                      Released: {question.champ.releaseDate.slice(0, 4)}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        playClickSound(soundEnabled);
                        setRevealedHints((h) => ({ ...h, year: true }));
                      }}
                      className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/5 px-3 py-1 font-semibold text-[#C8C3B8] hover:border-[#C89B3C]"
                    >
                      <HelpCircle className="h-3.5 w-3.5" />
                      Reveal Release Year
                    </button>
                  ))}
              </div>
            )}

            {status === 'playing' ? (
              <div className="space-y-3">
                <ChampionPicker
                  onSelect={handleGuess}
                  disabledIds={disabledIds}
                  autoFocus
                  placeholder="Which champion's splash art is this?"
                />
                {misses >= 1 && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleGiveUp}
                      className="inline-flex items-center gap-1.5 rounded-full border border-red-500/35 bg-red-500/10 px-3.5 py-1 text-xs font-semibold text-red-200 transition hover:bg-red-500/20"
                    >
                      <Flag className="h-3.5 w-3.5" />
                      Give Up
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#010A13]/75 p-4 sm:flex-row">
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-[#C89B3C]">
                    {status === 'won' ? 'Identified!' : 'Round Over'}
                  </p>
                  <p className="font-[var(--font-display)] text-xl font-bold text-[#F0E6D2]">
                    {question.champ.name}
                  </p>
                  <p className="text-xs text-[#A09B8C]">{question.subjectTitle}</p>
                </div>
                <button
                  type="button"
                  onClick={() => startRound(mode, status === 'lost')}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#C89B3C] to-[#A67C2E] px-5 py-2.5 text-sm font-extrabold uppercase tracking-wider text-[#010A13] transition hover:brightness-110"
                >
                  {status === 'won' ? (
                    <>
                      Next Splash <ArrowRight className="h-4 w-4" />
                    </>
                  ) : (
                    <>
                      <RotateCcw className="h-4 w-4" /> Play Again
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>

        {guesses.length > 0 && (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {guesses.map((g) => {
              const ok = g.id === question.champ.id;
              return (
                <div
                  key={g.id}
                  className={`flex items-center justify-between rounded-xl border px-3.5 py-2 text-sm ${
                    ok
                      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200'
                      : 'border-red-500/30 bg-red-500/10 text-red-200'
                  }`}
                >
                  <span className="font-semibold">{g.name}</span>
                  {ok ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </GameShell>
  );
}
