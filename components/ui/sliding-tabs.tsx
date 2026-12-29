"use client";

import type { CSSProperties } from "react";

export type SlidingTabItem<T extends string> = {
  value: T;
  label: string;
  badge?: string | number;
};

/**
 * Tab dengan indikator pil yang meluncur mulus mengikuti tab aktif.
 * Semua tab berbagi lebar sama (grid) agar gerakan indikator presisi.
 */
export function SlidingTabs<T extends string>({
  items,
  value,
  onChange,
  ariaLabel,
}: {
  items: readonly SlidingTabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
}) {
  const activeIndex = Math.max(
    0,
    items.findIndex((item) => item.value === value),
  );
  const style = {
    "--vf-tab-count": items.length,
    "--vf-tab-index": activeIndex,
  } as CSSProperties;

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="vf-sliding-tabs"
      style={style}
    >
      <span className="vf-sliding-indicator" aria-hidden="true" />
      {items.map((item) => {
        const selected = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(item.value)}
            className="vf-sliding-tab"
          >
            {item.label}
            {item.badge !== undefined ? (
              <span className="rounded-full bg-zinc-200/80 px-1.5 text-[11px] font-semibold text-zinc-600">
                {item.badge}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
