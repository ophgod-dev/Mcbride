"use client";

import { SCALE_MAX, SCALE_MIN } from "@/lib/questions";
import { cn } from "@/lib/utils";

export function ScoreScale({
  value,
  onChange,
  name,
}: {
  value: number | undefined;
  onChange: (v: number) => void;
  name: string;
}) {
  const options = [];
  for (let i = SCALE_MIN; i <= SCALE_MAX; i++) options.push(i);

  return (
    <div role="radiogroup" aria-label={name} className="flex flex-wrap gap-1.5">
      {options.map((n) => {
        const selected = value === n;
        return (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(n)}
            className={cn(
              "flex h-10 w-10 items-center justify-center rounded-md border text-sm font-semibold transition-colors",
              selected
                ? "border-[var(--primary)] bg-[var(--primary)] text-white"
                : "border-[var(--border)] bg-white text-[var(--foreground)] hover:border-[var(--primary)]",
            )}
          >
            {n}
          </button>
        );
      })}
    </div>
  );
}
