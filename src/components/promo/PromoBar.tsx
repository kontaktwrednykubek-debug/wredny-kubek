"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { usePathname } from "next/navigation";
import type { PromoBar as PromoBarData } from "@/lib/promo";
import { Countdown } from "./Countdown";

/** Kolorowy pasek promocyjny pod nagłówkiem — na każdej stronie. */
export function PromoBar() {
  const [bar, setBar] = React.useState<PromoBarData | null>(null);
  const [hidden, setHidden] = React.useState(false);

  const pathname = usePathname();

  const load = React.useCallback(() => {
    fetch("/api/promo-bar", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        setBar(j?.bar ?? null);
        setHidden(false);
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

  if (!bar || hidden) return null;

  const content = (
    <>
      <span className="min-w-0">{bar.text}</span>
      {bar.show_countdown && bar.ends_at && (
        <Countdown
          endsAt={bar.ends_at}
          onEnd={() => setHidden(true)}
          className="shrink-0 rounded bg-black/20 px-2 py-0.5 text-xs sm:text-sm"
        />
      )}
      {bar.link && <ChevronRight className="h-4 w-4 shrink-0" />}
    </>
  );

  const cls =
    "sticky top-20 z-30 flex w-full items-center justify-center gap-x-3 gap-y-1 px-4 py-2.5 text-center text-xs font-semibold leading-snug sm:text-sm";
  const style = { background: bar.bg_color, color: bar.text_color };

  return bar.link ? (
    <Link href={bar.link} className={`${cls} hover:brightness-110`} style={style}>
      {content}
    </Link>
  ) : (
    <div className={cls} style={style}>
      {content}
    </div>
  );
}
