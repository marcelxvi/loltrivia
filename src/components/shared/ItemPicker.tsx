import { useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Search } from 'lucide-react';
import { getItemIconUrl } from '../../lib/ddragon';
import type { ItemRecord } from '../../types/game';

interface ItemPickerProps {
  items: ItemRecord[];
  onSelect: (item: ItemRecord) => void;
  disabledIds?: Set<string>;
  disabled?: boolean;
  placeholder?: string;
}

export function ItemPicker({
  items,
  onSelect,
  disabledIds,
  disabled = false,
  placeholder = 'Search a Summoner’s Rift item...',
}: ItemPickerProps) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [highlightIdx, setHighlightIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pool = disabledIds ? items.filter((it) => !disabledIds.has(it.id)) : items;
    if (!q) return pool.slice(0, 8);
    const starts = pool.filter((it) => it.name.toLowerCase().startsWith(q));
    const contains = pool.filter(
      (it) => !it.name.toLowerCase().startsWith(q) && it.name.toLowerCase().includes(q)
    );
    return [...starts, ...contains].slice(0, 10);
  }, [items, query, disabledIds]);

  const handleChoose = (item: ItemRecord) => {
    setQuery('');
    setOpen(false);
    setHighlightIdx(0);
    onSelect(item);
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setHighlightIdx((p) => (results.length === 0 ? 0 : (p + 1) % results.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setOpen(true);
      setHighlightIdx((p) =>
        results.length === 0 ? 0 : (p - 1 + results.length) % results.length
      );
    } else if (e.key === 'Enter' && results.length > 0 && (open || query.trim())) {
      e.preventDefault();
      const target = results[Math.min(highlightIdx, results.length - 1)];
      if (target) handleChoose(target);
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
          placeholder={placeholder}
          onFocus={() => setOpen(true)}
          onBlur={() => window.setTimeout(() => setOpen(false), 140)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setHighlightIdx(0);
          }}
          onKeyDown={handleKeyDown}
          className="w-full rounded-xl border border-[#C89B3C]/40 bg-[#091428]/95 py-3 pr-4 pl-10 text-sm text-[#F0E6D2] placeholder-[#7E7A6E] transition focus:border-[#0AC8B9] focus:outline-none disabled:opacity-50"
        />
      </div>

      {open && !disabled && results.length > 0 && (
        <ul className="absolute right-0 left-0 z-40 mt-1.5 max-h-72 overflow-y-auto rounded-xl border border-[#C89B3C]/40 bg-[#091428] p-1.5 shadow-[0_18px_50px_rgba(0,0,0,0.85)]">
          {results.map((item, idx) => (
            <li key={item.id}>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  handleChoose(item);
                }}
                onMouseEnter={() => setHighlightIdx(idx)}
                className={`flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition ${
                  idx === highlightIdx
                    ? 'bg-[#C89B3C]/20 text-[#F0E6D2]'
                    : 'text-[#C8C3B8] hover:bg-white/5'
                }`}
              >
                <img
                  src={getItemIconUrl(item.image)}
                  alt={item.name}
                  className="h-8 w-8 shrink-0 rounded-md border border-[#C89B3C]/40 object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-[#F0E6D2]">
                    {item.name}
                  </p>
                  <p className="truncate text-[11px] text-[#A09B8C]">
                    {item.tier} · {item.statLabels.slice(0, 3).join(', ') || 'Utility'}
                  </p>
                </div>
                <span className="shrink-0 font-[var(--font-mono)] text-xs font-bold text-[#F59E0B]">
                  {item.goldTotal}g
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
