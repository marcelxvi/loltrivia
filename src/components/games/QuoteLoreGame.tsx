import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, BookOpen, Check, Flag, HelpCircle, Quote, RotateCcw, Volume2, X } from 'lucide-react';
import { CHAMPIONS, loadChampionDetails } from '../../lib/datasets';
import { getChampionIconUrl, getChampionSelectAudioUrl, supportsOggAudio } from '../../lib/ddragon';
import {
  createLoreQuoteQuestion,
  type LoreQuoteMode,
  type LoreQuoteQuestion,
} from '../../lib/games/loreQuote';
import { createRng, generateShortSeed } from '../../lib/rng';
import { playClickSound, playCorrectSound, playWrongSound } from '../../lib/sound';
import type { ChampionDetailRecord, ChampionRecord } from '../../types/game';
import { ChampionPicker } from '../shared/ChampionPicker';
import { GameShell } from '../shared/GameShell';

interface QuoteLoreGameProps {
  bestScore: number;
  seed?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onScoreUpdate: (score: number) => void;
  onBackToMenu: () => void;
}

export function QuoteLoreGame({
  bestScore,
  seed,
  soundEnabled,
  onToggleSound,
  onScoreUpdate,
  onBackToMenu,
}: QuoteLoreGameProps) {
  const [details, setDetails] = useState<Record<string, ChampionDetailRecord> | null>(null);
  const [mode, setMode] = useState<LoreQuoteMode>('mixed');
  const [question, setQuestion] = useState<LoreQuoteQuestion | null>(null);
  const [guesses, setGuesses] = useState<ChampionRecord[]>([]);
  const [status, setStatus] = useState<'playing' | 'won' | 'lost'>('playing');
  const [revealedHints, setRevealedHints] = useState<{
    region: boolean;
    role: boolean;
    clue: boolean;
  }>({ region: false, role: false, clue: false });
  const [streak, setStreak] = useState(0);
  const [audioFailed, setAudioFailed] = useState(false);
  const [activeSeed, setActiveSeed] = useState(() => seed || generateShortSeed());
  const [seedCopied, setSeedCopied] = useState(false);

  const canPlayOgg = useMemo(() => supportsOggAudio(), []);
  const usedKeysRef = useRef<Set<string>>(new Set());
  const rngRef = useRef<() => number>(createRng(`lore-quote:${activeSeed}`));
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    void loadChampionDetails().then((loaded) => {
      if (cancelled) return;
      setDetails(loaded);
      const q = createLoreQuoteQuestion('mixed', CHAMPIONS, loaded, usedKeysRef.current, rngRef.current);
      usedKeysRef.current.add(`${q.kind}:${q.champ.id}`);
      setQuestion(q);
    });
    return () => {
      cancelled = true;
      audioRef.current?.pause();
    };
  }, []);

  const disabledIds = useMemo(() => new Set(guesses.map((g) => g.id)), [guesses]);

  const startNext = useCallback(
    (nextMode: LoreQuoteMode, resetStreak: boolean) => {
      if (!details) return;
      audioRef.current?.pause();
      setAudioFailed(false);
      playClickSound(soundEnabled);

      if (resetStreak) {
        setStreak(0);
        const fresh = generateShortSeed();
        setActiveSeed(fresh);
        usedKeysRef.current = new Set();
        rngRef.current = createRng(`lore-quote:${fresh}`);
      }

      const q = createLoreQuoteQuestion(
        nextMode,
        CHAMPIONS,
        details,
        usedKeysRef.current,
        rngRef.current
      );
      usedKeysRef.current.add(`${q.kind}:${q.champ.id}`);
      setQuestion(q);
      setGuesses([]);
      setStatus('playing');
      setRevealedHints({ region: false, role: false, clue: false });
    },
    [details, soundEnabled]
  );

  const handleGuess = (champ: ChampionRecord) => {
    if (!question || status !== 'playing') return;
    const nextGuesses = [champ, ...guesses];
    setGuesses(nextGuesses);

    if (champ.id === question.champ.id) {
      const next = streak + 1;
      setStreak(next);
      setStatus('won');
      onScoreUpdate(next);
      playCorrectSound(next, soundEnabled);
    } else {
      playWrongSound(soundEnabled);
    }
  };

  const handleGiveUp = () => {
    if (!question || status !== 'playing') return;
    setStatus('lost');
    playWrongSound(soundEnabled);
  };

  const handlePlayVoice = () => {
    if (!question || !canPlayOgg) return;
    audioRef.current?.pause();
    const audio = new Audio(getChampionSelectAudioUrl(question.champ.key));
    audioRef.current = audio;
    audio.onerror = () => setAudioFailed(true);
    void audio.play().catch(() => setAudioFailed(true));
  };

  const handleShareSeed = () => {
    const url = `${window.location.origin}${window.location.pathname}#game/lore-quote?seed=${activeSeed}`;
    void navigator.clipboard?.writeText(url);
    setSeedCopied(true);
    window.setTimeout(() => setSeedCopied(false), 1800);
  };

  const misses = status === 'won' ? guesses.length - 1 : guesses.length;
  const nextHintAt = misses < 3 ? 3 : misses < 5 ? 5 : misses < 7 ? 7 : null;

  return (
    <GameShell
      title="Quote & Lore Match"
      subtitle="Identify champions from [REDACTED] bios & iconic voice lines"
      accentColor="#A855F7"
      streak={streak}
      best={Math.max(bestScore, streak)}
      soundEnabled={soundEnabled}
      onToggleSound={onToggleSound}
      onBackToMenu={onBackToMenu}
      onShareSeed={handleShareSeed}
      seedCopied={seedCopied}
      centerSlot={
        <div className="inline-flex rounded-full border border-white/15 bg-[#091428] p-0.5 text-xs">
          {(
            [
              ['mixed', 'Mixed'],
              ['lore', 'Redacted Lore'],
              ['quote', 'Quotes'],
            ] as [LoreQuoteMode, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setMode(id);
                startNext(id, true);
              }}
              className={`rounded-full px-3.5 py-1 font-semibold transition ${
                mode === id
                  ? 'bg-[#A855F7] text-white'
                  : 'text-[#A09B8C] hover:text-[#F0E6D2]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      }
    >
      {!question ? (
        <div className="flex flex-1 items-center justify-center">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#A855F7]/30 border-t-[#A855F7]" />
        </div>
      ) : (
        <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-5 py-2">
          <div className="rounded-2xl border border-[#C89B3C]/35 bg-[#091428]/90 p-6 shadow-[0_18px_50px_rgba(0,0,0,0.6)]">
            <div className="mb-4 flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#A855F7]/40 bg-[#A855F7]/15 px-3 py-1 font-bold uppercase tracking-wider text-[#D8B4FE]">
                {question.kind === 'quote' ? (
                  <>
                    <Quote className="h-3.5 w-3.5" /> Iconic Quote
                  </>
                ) : (
                  <>
                    <BookOpen className="h-3.5 w-3.5" /> Redacted Lore
                  </>
                )}
              </span>
              <span className="text-[#A09B8C]">
                Guesses: {misses}
                {nextHintAt !== null && status === 'playing'
                  ? ` · Next hint at ${nextHintAt}`
                  : ''}
              </span>
            </div>

            <blockquote className="rounded-xl border border-white/10 bg-[#010A13]/80 p-5 text-center leading-relaxed text-[#F0E6D2]">
              {question.kind === 'quote' ? (
                <p className="font-[var(--font-display)] text-lg italic sm:text-2xl">
                  “{question.promptText}”
                </p>
              ) : (
                <p className="text-sm text-[#D8D3C8] sm:text-base">{question.promptText}</p>
              )}
            </blockquote>

            {question.kind === 'quote' &&
              question.hasMatchingVoice &&
              canPlayOgg &&
              !audioFailed && (
              <div className="mt-3 flex justify-center">
                <button
                  type="button"
                  onClick={handlePlayVoice}
                  className="inline-flex items-center gap-2 rounded-full border border-[#A855F7]/45 bg-[#A855F7]/15 px-4 py-1.5 text-xs font-semibold text-[#E9D5FF] transition hover:bg-[#A855F7]/25"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  Play Champ Select Voice Clip
                </button>
              </div>
            )}

            {/* Delayed Click-to-Reveal Hints */}
            {misses >= 3 && status === 'playing' && (
              <div className="mt-4 flex flex-wrap justify-center gap-2 text-xs">
                {revealedHints.region ? (
                  <span className="rounded-full border border-[#0AC8B9]/40 bg-[#0AC8B9]/10 px-3 py-1 text-[#0AC8B9]">
                    Region: {question.champ.region}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      playClickSound(soundEnabled);
                      setRevealedHints((h) => ({ ...h, region: true }));
                    }}
                    className="inline-flex items-center gap-1 rounded-full border border-[#0AC8B9]/40 bg-[#0AC8B9]/10 px-3 py-1 font-semibold text-[#0AC8B9] hover:bg-[#0AC8B9]/20"
                  >
                    <HelpCircle className="h-3.5 w-3.5" />
                    Reveal Region
                  </button>
                )}

                {misses >= 5 &&
                  (revealedHints.role ? (
                    <span className="rounded-full border border-[#C89B3C]/40 bg-[#C89B3C]/10 px-3 py-1 text-[#F0E6D2]">
                      Role: {question.champ.positions.join(' / ')}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        playClickSound(soundEnabled);
                        setRevealedHints((h) => ({ ...h, role: true }));
                      }}
                      className="inline-flex items-center gap-1 rounded-full border border-[#C89B3C]/40 bg-[#C89B3C]/10 px-3 py-1 font-semibold text-[#C89B3C] hover:bg-[#C89B3C]/20"
                    >
                      <HelpCircle className="h-3.5 w-3.5" />
                      Reveal Role
                    </button>
                  ))}

                {misses >= 7 &&
                  question.hintText &&
                  (revealedHints.clue ? (
                    <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[#C8C3B8]">
                      Clue: {question.hintText}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        playClickSound(soundEnabled);
                        setRevealedHints((h) => ({ ...h, clue: true }));
                      }}
                      className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-3 py-1 font-semibold text-[#C8C3B8] hover:border-[#C89B3C]"
                    >
                      <HelpCircle className="h-3.5 w-3.5" />
                      Reveal Clue
                    </button>
                  ))}
              </div>
            )}

            <div className="mt-5">
              {status === 'playing' ? (
                <div className="space-y-3">
                  <ChampionPicker
                    onSelect={handleGuess}
                    disabledIds={disabledIds}
                    autoFocus
                    placeholder="Who said or lived this?"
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
                  <div className="flex items-center gap-3">
                    <img
                      src={getChampionIconUrl(question.champ.id)}
                      alt={question.champ.name}
                      className="h-12 w-12 rounded-xl border border-[#C89B3C]/50 object-cover"
                    />
                    <div>
                      <p
                        className={`text-xs font-bold uppercase tracking-widest ${
                          status === 'won' ? 'text-emerald-400' : 'text-red-400'
                        }`}
                      >
                        {status === 'won' ? 'Correct!' : 'Revealed'}
                      </p>
                      <h3 className="font-[var(--font-display)] text-xl font-bold text-[#F0E6D2]">
                        {question.champ.name}
                      </h3>
                      <p className="text-xs text-[#A09B8C] capitalize">{question.champ.title}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => startNext(mode, status === 'lost')}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#C89B3C] to-[#A67C2E] px-5 py-2.5 text-sm font-extrabold uppercase tracking-wider text-[#010A13]"
                  >
                    {status === 'won' ? (
                      <>
                        Next <ArrowRight className="h-4 w-4" />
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
      )}
    </GameShell>
  );
}
