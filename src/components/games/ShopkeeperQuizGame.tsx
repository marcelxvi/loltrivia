import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowRight, ArrowUp, Check, Coins, HelpCircle, RotateCcw, Sparkles } from 'lucide-react';
import { loadItems } from '../../lib/datasets';
import { getItemIconUrl } from '../../lib/ddragon';
import {
  createGoldQuizQuestion,
  createRecipeQuizQuestion,
  evaluateItemdleGuess,
  getItemdlePool,
  type GoldQuizQuestion,
  type ItemdleEvaluation,
  type RecipeQuizQuestion,
  type ShopkeeperSubMode,
} from '../../lib/games/shopkeeper';
import { createRng, generateShortSeed, pickSeeded } from '../../lib/rng';
import { playClickSound, playCorrectSound, playWrongSound } from '../../lib/sound';
import type { ItemRecord } from '../../types/game';
import { GameShell } from '../shared/GameShell';
import { ItemPicker } from '../shared/ItemPicker';

interface ShopkeeperQuizGameProps {
  bestScore: number;
  seed?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onScoreUpdate: (score: number) => void;
  onBackToMenu: () => void;
}

export function ShopkeeperQuizGame({
  bestScore,
  seed,
  soundEnabled,
  onToggleSound,
  onScoreUpdate,
  onBackToMenu,
}: ShopkeeperQuizGameProps) {
  const [items, setItems] = useState<ItemRecord[]>([]);
  const [subMode, setSubMode] = useState<ShopkeeperSubMode>('gold');
  const [streak, setStreak] = useState(0);
  const [activeSeed] = useState(() => seed || generateShortSeed());
  const [seedCopied, setSeedCopied] = useState(false);

  const rngRef = useRef<() => number>(createRng(`shopkeeper:${activeSeed}`));
  const usedGoldIds = useRef<Set<string>>(new Set());
  const usedRecipeIds = useRef<Set<string>>(new Set());

  // Gold Quiz state
  const [goldQ, setGoldQ] = useState<GoldQuizQuestion | null>(null);
  const [goldChoice, setGoldChoice] = useState<number | null>(null);

  // Recipe Quiz state
  const [recipeQ, setRecipeQ] = useState<RecipeQuizQuestion | null>(null);
  const [recipeChoiceId, setRecipeChoiceId] = useState<string | null>(null);

  // Itemdle state
  const [itemdleTarget, setItemdleTarget] = useState<ItemRecord | null>(null);
  const [itemdleGuesses, setItemdleGuesses] = useState<ItemdleEvaluation[]>([]);

  const itemdlePool = useMemo(() => getItemdlePool(items), [items]);
  const itemdleSolved = itemdleGuesses.some((g) => g.isCorrect);

  const rollGold = useCallback((loaded: ItemRecord[]) => {
    const q = createGoldQuizQuestion(loaded, usedGoldIds.current, rngRef.current);
    usedGoldIds.current.add(q.item.id);
    setGoldQ(q);
    setGoldChoice(null);
  }, []);

  const rollRecipe = useCallback((loaded: ItemRecord[]) => {
    const q = createRecipeQuizQuestion(loaded, usedRecipeIds.current, rngRef.current);
    usedRecipeIds.current.add(q.completedItem.id);
    setRecipeQ(q);
    setRecipeChoiceId(null);
  }, []);

  const rollItemdle = useCallback((loaded: ItemRecord[]) => {
    const pool = getItemdlePool(loaded);
    setItemdleTarget(pickSeeded(pool, rngRef.current));
    setItemdleGuesses([]);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void loadItems().then((loaded) => {
      if (cancelled) return;
      setItems(loaded);
      rollGold(loaded);
      rollRecipe(loaded);
      rollItemdle(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, [rollGold, rollRecipe, rollItemdle]);

  const handleGoldPick = (amount: number) => {
    if (!goldQ || goldChoice !== null) return;
    setGoldChoice(amount);
    if (amount === goldQ.item.goldTotal) {
      const next = streak + 1;
      setStreak(next);
      onScoreUpdate(next);
      playCorrectSound(next, soundEnabled);
    } else {
      playWrongSound(soundEnabled);
    }
  };

  const handleRecipePick = (id: string) => {
    if (!recipeQ || recipeChoiceId !== null) return;
    setRecipeChoiceId(id);
    if (id === recipeQ.missingComponent.id) {
      const next = streak + 1;
      setStreak(next);
      onScoreUpdate(next);
      playCorrectSound(next, soundEnabled);
    } else {
      playWrongSound(soundEnabled);
    }
  };

  const handleItemdlePick = (item: ItemRecord) => {
    if (!itemdleTarget || itemdleSolved) return;
    const ev = evaluateItemdleGuess(item, itemdleTarget);
    setItemdleGuesses((prev) => [ev, ...prev]);
    if (ev.isCorrect) {
      const next = streak + 1;
      setStreak(next);
      onScoreUpdate(next);
      playCorrectSound(next, soundEnabled);
    } else {
      playWrongSound(soundEnabled);
    }
  };

  const handleShareSeed = () => {
    const url = `${window.location.origin}${window.location.pathname}#game/shopkeeper?seed=${activeSeed}`;
    void navigator.clipboard?.writeText(url);
    setSeedCopied(true);
    window.setTimeout(() => setSeedCopied(false), 1800);
  };

  const disabledItemdleIds = useMemo(
    () => new Set(itemdleGuesses.map((g) => g.guess.id)),
    [itemdleGuesses]
  );

  return (
    <GameShell
      title="Shopkeeper's Quiz"
      subtitle="Master Summoner's Rift gold prices, recipes & stats"
      accentColor="#F59E0B"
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
              ['gold', 'Gold Cost'],
              ['recipe', 'Build Recipe'],
              ['itemdle', 'Itemdle'],
            ] as [ShopkeeperSubMode, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                playClickSound(soundEnabled);
                setSubMode(id);
              }}
              className={`rounded-full px-3.5 py-1 font-semibold transition ${
                subMode === id
                  ? 'bg-[#F59E0B] text-[#010A13]'
                  : 'text-[#A09B8C] hover:text-[#F0E6D2]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      }
    >
      {items.length === 0 ? (
        <div className="flex flex-1 items-center justify-center">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#F59E0B]/30 border-t-[#F59E0B]" />
        </div>
      ) : subMode === 'gold' && goldQ ? (
        <div className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center gap-4 py-2">
          <div className="rounded-2xl border border-[#C89B3C]/35 bg-[#091428]/90 p-6 text-center shadow-[0_18px_50px_rgba(0,0,0,0.6)]">
            <img
              src={getItemIconUrl(goldQ.item.image)}
              alt={goldQ.item.name}
              className="mx-auto h-20 w-20 rounded-xl border-2 border-[#F59E0B]/60 object-cover shadow-[0_0_24px_rgba(245,158,11,0.25)]"
            />
            <p className="mt-3 text-xs font-bold uppercase tracking-widest text-[#F59E0B]">
              {goldQ.item.tier}
            </p>
            <h2 className="mt-1 font-[var(--font-display)] text-2xl font-bold text-[#F0E6D2]">
              {goldQ.item.name}
            </h2>
            {goldQ.item.statLabels.length > 0 && (
              <div className="mt-2 flex flex-wrap justify-center gap-1.5">
                {goldQ.item.statLabels.map((lbl) => (
                  <span
                    key={lbl}
                    className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[11px] text-[#C8C3B8]"
                  >
                    {lbl}
                  </span>
                ))}
              </div>
            )}

            <p className="mt-5 text-xs font-semibold uppercase tracking-wider text-[#A09B8C]">
              How much total gold does this item cost?
            </p>
            <div className="mt-3 grid grid-cols-2 gap-3">
              {goldQ.choices.map((amount) => {
                const isAnswer = amount === goldQ.item.goldTotal;
                const picked = goldChoice === amount;
                let cls =
                  'border-white/15 bg-[#010A13]/80 text-[#F0E6D2] hover:border-[#F59E0B]';
                if (goldChoice !== null) {
                  if (isAnswer) cls = 'border-emerald-400 bg-emerald-500/20 text-emerald-200';
                  else if (picked) cls = 'border-red-400 bg-red-500/20 text-red-200';
                  else cls = 'border-white/10 bg-[#010A13]/50 text-[#7E7A6E]';
                }
                return (
                  <button
                    key={amount}
                    type="button"
                    disabled={goldChoice !== null}
                    onClick={() => handleGoldPick(amount)}
                    className={`flex items-center justify-center gap-2 rounded-xl border py-3 font-[var(--font-mono)] text-base font-bold transition ${cls}`}
                  >
                    <Coins className="h-4 w-4 text-[#F59E0B]" />
                    {amount.toLocaleString('en-US')}g
                  </button>
                );
              })}
            </div>

            {goldChoice !== null && (
              <button
                type="button"
                onClick={() => {
                  if (goldChoice !== goldQ.item.goldTotal) setStreak(0);
                  rollGold(items);
                }}
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#D97706] px-5 py-2.5 text-sm font-extrabold uppercase tracking-wider text-[#010A13] transition hover:brightness-110"
              >
                {goldChoice === goldQ.item.goldTotal ? (
                  <>
                    Next Item <ArrowRight className="h-4 w-4" />
                  </>
                ) : (
                  <>
                    <RotateCcw className="h-4 w-4" /> Continue
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      ) : subMode === 'recipe' && recipeQ ? (
        <div className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-4 py-2">
          <div className="rounded-2xl border border-[#C89B3C]/35 bg-[#091428]/90 p-6 text-center shadow-[0_18px_50px_rgba(0,0,0,0.6)]">
            <div className="flex flex-col items-center">
              <img
                src={getItemIconUrl(recipeQ.completedItem.image)}
                alt={recipeQ.completedItem.name}
                className="h-16 w-16 rounded-xl border-2 border-[#C89B3C] object-cover"
              />
              <h2 className="mt-2 font-[var(--font-display)] text-xl font-bold text-[#F0E6D2]">
                {recipeQ.completedItem.name}
              </h2>
              <span className="font-[var(--font-mono)] text-xs text-[#F59E0B]">
                {recipeQ.completedItem.goldTotal}g ({recipeQ.completedItem.goldBase}g combine)
              </span>
            </div>

            {/* Components Row */}
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3 rounded-xl border border-white/10 bg-[#010A13]/70 p-4">
              {recipeQ.knownComponents.map((comp, idx) => (
                <div key={`${comp.id}-${idx}`} className="flex flex-col items-center gap-1">
                  <img
                    src={getItemIconUrl(comp.image)}
                    alt={comp.name}
                    title={comp.name}
                    className="h-12 w-12 rounded-lg border border-white/20 object-cover"
                  />
                  <span className="max-w-[84px] truncate text-[10px] text-[#A09B8C]">
                    {comp.name}
                  </span>
                </div>
              ))}
              <div className="flex flex-col items-center gap-1">
                {recipeChoiceId === null ? (
                  <div className="flex h-12 w-12 items-center justify-center rounded-lg border-2 border-dashed border-[#F59E0B] bg-[#F59E0B]/10 text-[#F59E0B]">
                    <HelpCircle className="h-5 w-5" />
                  </div>
                ) : (
                  <img
                    src={getItemIconUrl(recipeQ.missingComponent.image)}
                    alt={recipeQ.missingComponent.name}
                    className="h-12 w-12 rounded-lg border-2 border-emerald-400 object-cover"
                  />
                )}
                <span className="text-[10px] font-bold text-[#F59E0B]">
                  {recipeChoiceId === null ? 'Missing' : recipeQ.missingComponent.name}
                </span>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {recipeQ.options.map((opt) => {
                const isAnswer = opt.id === recipeQ.missingComponent.id;
                const picked = recipeChoiceId === opt.id;
                let cls =
                  'border-white/15 bg-[#010A13]/80 hover:border-[#F59E0B]';
                if (recipeChoiceId !== null) {
                  if (isAnswer) cls = 'border-emerald-400 bg-emerald-500/20';
                  else if (picked) cls = 'border-red-400 bg-red-500/20';
                  else cls = 'border-white/10 bg-[#010A13]/40 opacity-60';
                }
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={recipeChoiceId !== null}
                    onClick={() => handleRecipePick(opt.id)}
                    className={`flex items-center gap-3 rounded-xl border p-2.5 text-left transition ${cls}`}
                  >
                    <img
                      src={getItemIconUrl(opt.image)}
                      alt={opt.name}
                      className="h-10 w-10 shrink-0 rounded-lg border border-white/15 object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-[#F0E6D2]">{opt.name}</p>
                      <p className="font-[var(--font-mono)] text-xs text-[#F59E0B]">
                        {opt.goldTotal}g
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {recipeChoiceId !== null && (
              <button
                type="button"
                onClick={() => {
                  if (recipeChoiceId !== recipeQ.missingComponent.id) setStreak(0);
                  rollRecipe(items);
                }}
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#D97706] px-5 py-2.5 text-sm font-extrabold uppercase tracking-wider text-[#010A13] transition hover:brightness-110"
              >
                Next Recipe <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      ) : (
        itemdleTarget && (
          <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-4 py-2">
            <div className="rounded-2xl border border-[#C89B3C]/35 bg-[#091428]/85 p-5">
              {!itemdleSolved ? (
                <ItemPicker
                  items={itemdlePool}
                  onSelect={handleItemdlePick}
                  disabledIds={disabledItemdleIds}
                  placeholder="Guess the mystery Legendary or Boots item..."
                />
              ) : (
                <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
                  <div className="flex items-center gap-3">
                    <img
                      src={getItemIconUrl(itemdleTarget.image)}
                      alt={itemdleTarget.name}
                      className="h-12 w-12 rounded-xl border-2 border-emerald-400 object-cover"
                    />
                    <div>
                      <p className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-widest text-emerald-400">
                        <Sparkles className="h-3.5 w-3.5" /> Found in {itemdleGuesses.length} tries!
                      </p>
                      <h2 className="font-[var(--font-display)] text-xl font-bold text-[#F0E6D2]">
                        {itemdleTarget.name}
                      </h2>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => rollItemdle(items)}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#D97706] px-5 py-2.5 text-sm font-extrabold uppercase tracking-wider text-[#010A13]"
                  >
                    <Check className="h-4 w-4" /> Next Itemdle
                  </button>
                </div>
              )}
            </div>

            {itemdleGuesses.length > 0 && (
              <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#091428]/70 p-3">
                <div className="min-w-[580px] space-y-2">
                  <div className="grid grid-cols-5 gap-2 text-center text-[11px] font-bold uppercase tracking-wider text-[#A09B8C]">
                    <span>Item</span>
                    <span>Tier</span>
                    <span>Gold Cost</span>
                    <span>Stats</span>
                    <span>Components</span>
                  </div>
                  {itemdleGuesses.map((ev) => {
                    const pill = (match: 'exact' | 'partial' | 'wrong') =>
                      match === 'exact'
                        ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                        : match === 'partial'
                          ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                          : 'border-red-500/40 bg-red-500/15 text-red-200';
                    return (
                      <div key={ev.guess.id} className="grid grid-cols-5 gap-2 text-center text-xs font-bold">
                        <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#010A13]/80 p-2 text-left">
                          <img
                            src={getItemIconUrl(ev.guess.image)}
                            alt={ev.guess.name}
                            className="h-8 w-8 shrink-0 rounded-md object-cover"
                          />
                          <span className="truncate text-[#F0E6D2]">{ev.guess.name}</span>
                        </div>
                        <div className={`flex items-center justify-center rounded-xl border p-2 ${pill(ev.tierMatch)}`}>
                          {ev.guess.tier}
                        </div>
                        <div
                          className={`flex items-center justify-center gap-1 rounded-xl border p-2 font-[var(--font-mono)] ${pill(
                            ev.goldDirection === 'exact' ? 'exact' : 'wrong'
                          )}`}
                        >
                          {ev.guess.goldTotal}g
                          {ev.goldDirection === 'higher' && <ArrowUp className="h-3.5 w-3.5" />}
                          {ev.goldDirection === 'lower' && <ArrowDown className="h-3.5 w-3.5" />}
                        </div>
                        <div className={`flex items-center justify-center rounded-xl border p-2 ${pill(ev.statsMatch)}`}>
                          {ev.guess.statLabels.slice(0, 3).join(', ') || 'Utility'}
                        </div>
                        <div
                          className={`flex items-center justify-center gap-1 rounded-xl border p-2 font-[var(--font-mono)] ${pill(
                            ev.componentCountDirection === 'exact' ? 'exact' : 'wrong'
                          )}`}
                        >
                          {ev.guess.from.length}
                          {ev.componentCountDirection === 'higher' && <ArrowUp className="h-3.5 w-3.5" />}
                          {ev.componentCountDirection === 'lower' && <ArrowDown className="h-3.5 w-3.5" />}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )
      )}
    </GameShell>
  );
}
