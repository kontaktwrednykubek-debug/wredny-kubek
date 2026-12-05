"use client";

import * as React from "react";
import Link from "next/link";
import { Check, Copy, X } from "lucide-react";
import type { Popup } from "@/lib/popups";
import { SantaArt } from "./SantaArt";

type CardData = Pick<
  Popup,
  "title" | "text" | "code" | "image_url" | "decoration" | "bg_color" | "text_color" | "button_text" | "button_link"
>;

/** Kopiuje tekst do schowka (z zapasową metodą dla starszych przeglądarek). */
async function copyText(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = value;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

const SNOW = Array.from({ length: 14 }, (_, i) => ({
  left: (i * 37) % 100,
  delay: (i * 0.7) % 5,
  duration: 5 + ((i * 1.3) % 4),
  size: 4 + (i % 3) * 2,
}));

/**
 * Wygląd wyskakującego okienka (używany na stronie i jako podgląd w panelu).
 * Grafika (zdjęcie PNG z przezroczystością albo wbudowany Mikołaj) wystaje nad kartę.
 */
export function PopupCard({
  popup,
  onClose,
  onLinkClick,
}: {
  popup: CardData;
  onClose?: () => void;
  onLinkClick?: () => void;
}) {
  const [copied, setCopied] = React.useState(false);
  const [copyFailed, setCopyFailed] = React.useState(false);
  const codeRef = React.useRef<HTMLSpanElement>(null);
  const santa = !popup.image_url && popup.decoration === "santa";
  const hasArt = Boolean(popup.image_url) || santa;

  async function copy() {
    if (!popup.code) return;
    if (await copyText(popup.code)) {
      setCopyFailed(false);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } else if (codeRef.current) {
      // Przeglądarka zablokowała schowek — zaznacz kod do ręcznego skopiowania.
      const range = document.createRange();
      range.selectNodeContents(codeRef.current);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
      setCopyFailed(true);
    }
  }

  return (
    <div className={`pp-pop relative w-full max-w-sm ${hasArt ? "pt-32 sm:pt-36" : ""}`}>
      <style>{`
        @keyframes pp-pop { 0% { opacity: 0; transform: translateY(24px) scale(.92) } 100% { opacity: 1; transform: none } }
        @keyframes pp-float { 0%,100% { transform: translate(-50%, 0) rotate(-3deg) } 50% { transform: translate(-50%, -8px) rotate(3deg) } }
        @keyframes pp-ho { 0%,100% { transform: translateY(0) rotate(-4deg) } 50% { transform: translateY(-5px) rotate(4deg) } }
        @keyframes pp-snow { 0% { transform: translateY(-10%); opacity: 0 } 10% { opacity: .9 } 100% { transform: translateY(520px); opacity: 0 } }
        .pp-pop { animation: pp-pop .45s cubic-bezier(.2,.9,.3,1.2) both }
        .pp-float { animation: pp-float 3.2s ease-in-out infinite }
        .pp-ho span { display: inline-block; animation: pp-ho 1s ease-in-out infinite }
        @media (prefers-reduced-motion: reduce) { .pp-pop, .pp-float, .pp-ho span, .pp-flake { animation: none !important } }
      `}</style>

      {hasArt && (
        <div className="pp-float pointer-events-none absolute left-1/2 top-0 z-10 h-48 w-40 drop-shadow-[0_10px_18px_rgba(0,0,0,0.35)] sm:h-52 sm:w-44">
          {popup.image_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={popup.image_url} alt="" className="h-full w-full object-contain" />
          ) : (
            <SantaArt className="h-full w-full" />
          )}
        </div>
      )}

      <div
        className="relative overflow-hidden rounded-3xl px-6 pb-6 text-center shadow-2xl ring-1 ring-white/20"
        style={{
          background: `radial-gradient(120% 90% at 50% 0%, rgba(255,255,255,0.22), transparent 60%), ${popup.bg_color}`,
          color: popup.text_color,
          paddingTop: hasArt ? "3.75rem" : "2rem",
        }}
      >
        {/* Śnieg */}
        <div className="pointer-events-none absolute inset-0" aria-hidden>
          {SNOW.map((f, i) => (
            <span
              key={i}
              className="pp-flake absolute top-0 rounded-full bg-white/80"
              style={{
                left: `${f.left}%`,
                width: f.size,
                height: f.size,
                animation: `pp-snow ${f.duration}s linear ${f.delay}s infinite`,
              }}
            />
          ))}
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Zamknij"
            className="absolute right-3 top-3 z-10 rounded-full bg-black/20 p-1.5 transition hover:bg-black/35"
          >
            <X className="h-4 w-4" />
          </button>
        )}

        <div className="relative">
          {santa && (
            <p className="pp-ho mb-1 text-lg font-black tracking-wide text-amber-200 drop-shadow">
              {"Ho, ho, ho!".split(" ").map((w, i) => (
                <span key={i} className="mx-0.5" style={{ animationDelay: `${i * 0.15}s` }}>
                  {w}
                </span>
              ))}
            </p>
          )}
          <h2 className="text-2xl font-extrabold leading-tight drop-shadow-sm">{popup.title}</h2>
          {popup.text && (
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed opacity-90">{popup.text}</p>
          )}

          {popup.code && (
            <div className="mt-5">
              <p className="mb-1.5 text-xs font-semibold uppercase tracking-widest opacity-80">
                Twój kod rabatowy
              </p>
              <div className="flex items-stretch gap-2">
                <span
                  ref={codeRef}
                  className="flex flex-1 select-all items-center justify-center rounded-xl border-2 border-dashed bg-white/15 px-3 py-2.5 font-mono text-xl font-black tracking-widest"
                  style={{ borderColor: "currentColor" }}
                >
                  {popup.code}
                </span>
                <button
                  type="button"
                  onClick={copy}
                  className="flex shrink-0 items-center gap-1.5 rounded-xl bg-white px-4 text-sm font-bold text-neutral-900 shadow transition hover:scale-105 active:scale-95"
                >
                  {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                  {copied ? "Skopiowano!" : "Kopiuj"}
                </button>
              </div>
              <p className="mt-1.5 text-xs opacity-75">
                {copyFailed
                  ? "Kod zaznaczony — przytrzymaj go lub naciśnij Ctrl+C, aby skopiować."
                  : "Wklej go w koszyku przy podsumowaniu zamówienia."}
              </p>
            </div>
          )}

          {popup.button_text && popup.button_link && (
            <Link
              href={popup.button_link}
              onClick={onLinkClick}
              className="mt-5 inline-flex w-full items-center justify-center rounded-xl bg-black/25 px-4 py-3 text-sm font-bold ring-1 ring-white/30 transition hover:bg-black/35"
            >
              {popup.button_text}
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
