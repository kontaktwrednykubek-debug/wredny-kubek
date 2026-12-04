"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { usePathname } from "next/navigation";
import type { PromoBar as PromoBarData, PromoBarMessage } from "@/lib/promo";
import { Countdown } from "./Countdown";

/** Co ile ms pasek przechodzi do następnej promocji. */
const ROTATE_MS = 5000;

/**
 * Kolorowy pasek promocyjny pod nagłówkiem — na każdej stronie.
 * Przewija po kolei: własny napis paska + wszystkie trwające promocje.
 */
export function PromoBar() {
  const [bar, setBar] = React.useState<PromoBarData | null>(null);
  const [messages, setMessages] = React.useState<PromoBarMessage[]>([]);
  // Napisy, których zegar już minął (chowamy je bez przeładowania).
  const [ended, setEnded] = React.useState<Set<string>>(new Set());
  const [index, setIndex] = React.useState(0);
  const [visible, setVisible] = React.useState(true);
  const [paused, setPaused] = React.useState(false);

  const pathname = usePathname();

  const load = React.useCallback(() => {
    fetch("/api/promo-bar", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        setBar(j?.bar ?? null);
        setMessages(Array.isArray(j?.messages) ? j.messages : []);
        setEnded(new Set());
      })
      .catch(() => {});
  }, []);

  // Pobieramy przy każdej zmianie strony, żeby zmiany z panelu były widoczne od razu.
  React.useEffect(() => {
    load();
  }, [pathname, load]);

  // Zapis w panelu (Pasek / Promocje) — odśwież pasek bez przeładowania strony.
  React.useEffect(() => {
    window.addEventListener("promo-bar:updated", load);
    return () => window.removeEventListener("promo-bar:updated", load);
  }, [load]);

  const list = React.useMemo(
    () => messages.filter((m) => !ended.has(m.text)),
    [messages, ended],
  );
  const count = list.length;
  const current = count ? list[index % count] : null;

  // Przewijanie: krótkie wygaszenie → zmiana napisu → pojawienie się.
  React.useEffect(() => {
    if (count < 2 || paused) return;
    let swap: ReturnType<typeof setTimeout>;
    const t = setInterval(() => {
      setVisible(false);
      swap = setTimeout(() => {
        setIndex((i) => (i + 1) % count);
        setVisible(true);
      }, 250);
    }, ROTATE_MS);
    return () => {
      clearInterval(t);
      clearTimeout(swap);
    };
  }, [count, paused]);

  if (!bar || !current) return null;

  const content = (
    <span
      className={`flex min-w-0 items-center justify-center gap-x-3 gap-y-1 transition-opacity duration-200 ${
        visible ? "opacity-100" : "opacity-0"
      }`}
    >
      <span className="min-w-0">{current.text}</span>
      {current.ends_at && (
        <Countdown
          key={current.text}
          endsAt={current.ends_at}
          onEnd={() => setEnded((s) => new Set(s).add(current.text))}
          className="shrink-0 rounded bg-black/20 px-2 py-0.5 text-xs sm:text-sm"
        />
      )}
      {current.link && <ChevronRight className="h-4 w-4 shrink-0" />}
    </span>
  );

  const dots =
    count > 1 ? (
      <span className="flex shrink-0 gap-1" aria-hidden>
        {list.map((m, i) => (
          <span
            key={m.text}
            className={`h-1.5 w-1.5 rounded-full bg-current ${
              i === index % count ? "opacity-100" : "opacity-40"
            }`}
          />
        ))}
      </span>
    ) : null;

  const cls =
    "sticky top-20 z-30 flex w-full items-center justify-center gap-x-3 px-4 py-2.5 text-center text-xs font-semibold leading-snug sm:text-sm";
  const style = { background: bar.bg_color, color: bar.text_color };
  const hover = {
    onMouseEnter: () => setPaused(true),
    onMouseLeave: () => setPaused(false),
  };

  return current.link ? (
    <Link
      href={current.link}
      className={`${cls} hover:brightness-110`}
      style={style}
      aria-live="polite"
      {...hover}
    >
      {content}
      {dots}
    </Link>
  ) : (
    <div className={cls} style={style} aria-live="polite" {...hover}>
      {content}
      {dots}
    </div>
  );
}
