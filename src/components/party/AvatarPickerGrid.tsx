import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { CHAMPIONS, getChampionById } from '../../lib/datasets';
import { getChampionIconUrl } from '../../lib/ddragon';

interface AvatarPickerGridProps {
  selectedChampId: string;
  onSelect: (champId: string) => void;
  compact?: boolean;
}

export function AvatarPickerGrid({
  selectedChampId,
  onSelect,
  compact = false,
}: AvatarPickerGridProps) {
  const [query, setQuery] = useState('');

  const selectedChamp = getChampionById(selectedChampId);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return CHAMPIONS;
    return CHAMPIONS.filter(
      (c) =>
        c.name.toLowerCase().includes(q) || c.id.toLowerCase().includes(q)
    );
  }, [query]);

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <img
            src={getChampionIconUrl(selectedChampId)}
            alt={selectedChamp?.name ?? selectedChampId}
            className="h-7 w-7 rounded-md border border-[#0AC8B9] object-cover"
          />
          <span className="text-xs font-semibold text-[#F0E6D2]">
            {selectedChamp?.name ?? selectedChampId}
          </span>
        </div>
        <span className="text-[11px] text-[#A09B8C]">
          {filtered.length} / {CHAMPIONS.length}
        </span>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#A09B8C]" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={`Search ${CHAMPIONS.length} champions...`}
          className="w-full rounded-lg border border-white/15 bg-[#010A13] py-1.5 pr-3 pl-8 text-xs text-[#F0E6D2] placeholder-[#7E7A6E] focus:border-[#0AC8B9] focus:outline-none"
        />
      </div>

      <div
        className={`grid grid-cols-6 gap-1.5 overflow-y-auto pr-1 ${
          compact ? 'max-h-40' : 'max-h-52'
        }`}
      >
        {filtered.map((c) => {
          const active = c.id === selectedChampId;
          return (
            <button
              key={c.id}
              type="button"
              title={c.name}
              onClick={() => onSelect(c.id)}
              className={`overflow-hidden rounded-lg border-2 transition ${
                active
                  ? 'scale-105 border-[#0AC8B9] ring-1 ring-[#0AC8B9]/60'
                  : 'border-transparent opacity-75 hover:opacity-100'
              }`}
            >
              <img
                src={getChampionIconUrl(c.id)}
                alt={c.name}
                loading="lazy"
                className="h-10 w-full object-cover"
              />
            </button>
          );
        })}
        {filtered.length === 0 && (
          <p className="col-span-6 py-4 text-center text-xs text-[#7E7A6E]">
            No champions match &ldquo;{query}&rdquo;.
          </p>
        )}
      </div>
    </div>
  );
}
