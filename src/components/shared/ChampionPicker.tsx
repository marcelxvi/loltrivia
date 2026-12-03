import { useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Search } from 'lucide-react';
import { normalizeChampionQuery, searchChampions } from '../../lib/championSearch';
import { CHAMPIONS } from '../../lib/datasets';
import { getChampionIconUrl } from '../../lib/ddragon';
import type { ChampionRecord } from '../../types/game';

interface ChampionPickerProps {
  onSelect: (champion: ChampionRecord) => void;
  disabledIds?: Set<string>;
  disabled?: boolean;
  placeholder?: string;
  autoFocus?: boolean;
  showMetadata?: boolean;
}

export function ChampionPicker({
  onSelect,
  disabledIds,
  disabled = false,
  placeholder = 'Type a champion name (e.g. Jhin, asol, tf)...',
  autoFocus = false,
  showMetadata = true,
}: ChampionPickerProps) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [highlightIdx, setHighlightIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const results = useMemo(() => {
    const q = normalizeChampionQuery(query);
    const pool = disabledIds
      ? CHAMPIONS.filter((c) => !disabledIds.has(c.id))
      : CHAMPIONS;

    return searchChampions(pool, query, q ? 10 : 8);
  }, [query, disabledIds]);

  const handleChoose = (champ: ChampionRecord) => {
    setQuery('');
    setOpen(false);
    setHighlightIdx(0);
    onSelect(champ);
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      setOpen(true);
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIdx((prev) => (results.length === 0 ? 0 : (prev + 1) % results.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIdx((prev) =>
        results.length === 0 ? 0 : (prev - 1 + results.length) % results.length
      );
    } else if (e.key === 'Enter') {
      if (results.length > 0 && (open || query.trim().length > 0)) {
        e.preventDefault();
        const target = results[Math.min(highlightIdx, results.length - 1)];
        if (target) handleChoose(target);
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div className="relative w-full">
      <div className="relative flex items-center">
        <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#C89B3C]" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          disabled={disabled}
          autoFocus={autoFocus}
          placeholder={placeholder}
          onFocus={() => setOpen(true)}
          onBlur={() => {
            window.setTimeout(() => setOpen(false), 140);
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setHighlightIdx(0);
          }}
          onKeyDown={handleKeyDown}
          className="w-full rounded-xl border border-[#C89B3C]/40 bg-[#091428]/95 py-3 pr-4 pl-10 text-sm text-[#F0E6D2] placeholder-[#7E7A6E] shadow-inner transition focus:border-[#0AC8B9] focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
        />
      </div>

      {open && !disabled && results.length > 0 && (
        <ul className="absolute right-0 left-0 z-40 mt-1.5 max-h-72 overflow-y-auto rounded-xl border border-[#C89B3C]/40 bg-[#091428] p-1.5 shadow-[0_18px_50px_rgba(0,0,0,0.85)]">
          {results.map((champ, idx) => {
            const active = idx === highlightIdx;
            return (
              <li key={champ.id}>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleChoose(champ);
                  }}
                  onMouseEnter={() => setHighlightIdx(idx)}
                  className={`flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition ${
                    active
                      ? 'bg-[#C89B3C]/20 text-[#F0E6D2]'
                      : 'text-[#C8C3B8] hover:bg-white/5'
                  }`}
                >
                  <img
                    src={getChampionIconUrl(champ.id)}
                    alt={champ.name}
                    className="h-8 w-8 shrink-0 rounded-md border border-[#C89B3C]/40 object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-[#F0E6D2]">
                      {champ.name}
                    </p>
                    {showMetadata && (
                      <p className="truncate text-[11px] text-[#A09B8C]">
                        {champ.positions.join(' / ')} · {champ.region}
                      </p>
                    )}
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
