"use client";

import * as React from "react";

function parts(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return {
    d: Math.floor(s / 86400),
    h: Math.floor((s % 86400) / 3600),
    m: Math.floor((s % 3600) / 60),
    s: s % 60,
  };
}

/** Pozostały czas do `endsAt`; null przed montażem (bez rozjazdu SSR). */
export function useRemaining(endsAt: string | null): number | null {
  const [left, setLeft] = React.useState<number | null>(null);
  React.useEffect(() => {
    if (!endsAt) return;
    const end = new Date(endsAt).getTime();
    const tick = () => setLeft(end - Date.now());
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [endsAt]);
  return left;
}

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Odliczanie dni : godz : min : sek. Gdy czas minie, wywołuje `onEnd`
 * i nic nie renderuje.
 */
export function Countdown({
  endsAt,
  variant = "inline",
  onEnd,
  className = "",
}: {
  endsAt: string;
  variant?: "inline" | "boxes";
  onEnd?: () => void;
  className?: string;
}) {
  const left = useRemaining(endsAt);
  const ended = left != null && left <= 0;

  React.useEffect(() => {
    if (ended) onEnd?.();
  }, [ended, onEnd]);

  if (left == null || ended) return null;
  const p = parts(left);

  if (variant === "inline") {
    return (
      <span className={`font-mono tabular-nums ${className}`}>
        {p.d > 0 && `${p.d}d `}
        {pad(p.h)}:{pad(p.m)}:{pad(p.s)}
      </span>
    );
  }

  const cells: [number, string][] = [
    [p.d, "dni"],
    [p.h, "godz."],
    [p.m, "min"],
    [p.s, "sek"],
  ];
  return (
    <div className={`flex items-start gap-1.5 ${className}`}>
      {cells.map(([v, label], i) => (
        <React.Fragment key={label}>
          {i > 0 && <span className="pt-1.5 text-lg font-bold opacity-60">:</span>}
          <div className="flex flex-col items-center">
            <span className="min-w-[2.5rem] rounded-lg bg-foreground/10 px-2 py-1 text-center font-mono text-xl font-bold tabular-nums">
              {pad(v)}
            </span>
            <span className="mt-0.5 text-[10px] uppercase tracking-wide opacity-70">{label}</span>
          </div>
        </React.Fragment>
      ))}
    </div>
  );
}
