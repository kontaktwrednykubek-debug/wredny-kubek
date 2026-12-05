"use client";

import * as React from "react";
import { usePathname, useSearchParams } from "next/navigation";
import type { Popup } from "@/lib/popups";
import { PopupCard } from "./PopupCard";

/** Strony sklepu, na których może wyskoczyć okienko (nigdy panel, koszyk, logowanie). */
function isShopPage(path: string): boolean {
  return (
    path === "/" ||
    path === "/sklep" ||
    path.startsWith("/sklep/") ||
    ["/nowosci", "/promocje", "/wyprzedaz", "/opinie"].includes(path)
  );
}

function seenKey(p: Popup): string {
  const day = new Date().toLocaleDateString("sv-SE"); // RRRR-MM-DD, lokalnie
  return `popup-seen-${p.id}-${day}`;
}

/**
 * Wyskakujące okienko z panelu (Okienka). Pojawia się po `delay_seconds`
 * na stronach sklepu, raz dziennie na odwiedzającego.
 * Podgląd bez czekania: dopisz do adresu ?popup=podglad
 */
export function PromoPopup() {
  const pathname = usePathname() ?? "/";
  const searchParams = useSearchParams();
  const preview = searchParams?.get("popup") === "podglad";
  const [popup, setPopup] = React.useState<Popup | null>(null);
  const [open, setOpen] = React.useState(false);
  const pathRef = React.useRef(pathname);
  pathRef.current = pathname;

  React.useEffect(() => {
    fetch(preview ? "/api/popups?podglad=1" : "/api/popups", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => setPopup(j?.popup ?? null))
      .catch(() => {});
  }, [preview]);

  const allowedHere = React.useCallback(
    (p: Popup, path: string) => (p.pages === "home" ? path === "/" : isShopPage(path)),
    [],
  );

  // Odliczanie startuje na pierwszej pasującej stronie i trwa przy przechodzeniu po sklepie.
  const eligible = Boolean(popup && allowedHere(popup, pathname));
  React.useEffect(() => {
    if (!popup || !eligible || open) return;
    if (!preview) {
      try {
        if (localStorage.getItem(seenKey(popup))) return;
      } catch {}
    }
    const t = setTimeout(
      () => {
        if (allowedHere(popup, pathRef.current)) setOpen(true);
      },
      preview ? 800 : popup.delay_seconds * 1000,
    );
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [popup, eligible, preview]);

  const close = React.useCallback(() => {
    setOpen(false);
    if (popup) {
      try {
        localStorage.setItem(seenKey(popup), "1");
      } catch {}
    }
  }, [popup]);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  if (!popup || !open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={popup.title}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
      onClick={(e) => e.target === e.currentTarget && close()}
    >
      <PopupCard popup={popup} onClose={close} onLinkClick={close} />
    </div>
  );
}
