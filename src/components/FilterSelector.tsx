"use client";

import { SlidersHorizontal } from "lucide-react";
import { FILTERS } from "@/lib/constants";
import type { FilterId } from "@/lib/types";
import { LiquidGlass } from "./LiquidGlass";

interface FilterSelectorProps {
  activeFilter: FilterId;
  syncFilter: boolean;
  onSelectFilter: (filterId: FilterId) => void;
  onToggleSync: (sync: boolean) => void;
  disabled?: boolean;
}

export function FilterSelector({
  activeFilter,
  syncFilter,
  onSelectFilter,
  onToggleSync,
  disabled = false,
}: FilterSelectorProps) {
  return (
    <LiquidGlass className="rounded-[24px] p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-3.5 w-3.5 text-graphite/70" />
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-brown">
            Film Stock
          </span>
        </div>

        <label className="flex cursor-pointer items-center gap-2 text-xs font-light text-muted-brown">
          <input
            type="checkbox"
            checked={syncFilter}
            disabled={disabled}
            onChange={(e) => onToggleSync(e.target.checked)}
            className="h-3.5 w-3.5 accent-graphite"
          />
          <span>Sync across both cameras</span>
        </label>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {FILTERS.map((filter) => {
          const selected = activeFilter === filter.id;
          return (
            <button
              key={filter.id}
              type="button"
              disabled={disabled}
              onClick={() => onSelectFilter(filter.id)}
              title={filter.description}
              className={`shrink-0 rounded-full border px-3.5 py-2 text-xs transition-all ${
                selected
                  ? "border-graphite bg-graphite text-ivory shadow-sm"
                  : "border-white/80 bg-white/60 text-graphite hover:bg-white"
              } disabled:opacity-55`}
            >
              <div className="flex items-center gap-2">
                <span
                  className="inline-block h-3 w-3 rounded-full border border-graphite/15"
                  style={{
                    background: selected ? "#F1DDE2" : "#D7C4A5",
                    filter: filter.cssFilter,
                  }}
                />
                <span className="whitespace-nowrap font-normal">
                  {filter.shortLabel}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </LiquidGlass>
  );
}
