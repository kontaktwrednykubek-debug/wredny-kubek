"use client";

import * as React from "react";
import Link from "next/link";
import { Cookie } from "lucide-react";
import { OPEN_CONSENT_EVENT, readConsent, saveConsent } from "./consent";

/**
 * Baner zgody na cookies (Consent Mode v2). Pokazuje się, dopóki klient nie
 * wybierze; „Akceptuję” i „Tylko niezbędne” są równorzędne (jak wymaga UODO/EROD).
 * Link „Ustawienia cookies” w stopce otwiera go ponownie.
 */
export function CookieConsentBanner() {
  const [open, setOpen] = React.useState(false);
  const [details, setDetails] = React.useState(false);
  const [analytics, setAnalytics] = React.useState(false);
  const [marketing, setMarketing] = React.useState(false);

  React.useEffect(() => {
    if (!readConsent()) setOpen(true);
    const reopen = () => {
      const c = readConsent();
      setAnalytics(c?.analytics ?? false);
      setMarketing(c?.marketing ?? false);
      setDetails(true);
      setOpen(true);
    };
    window.addEventListener(OPEN_CONSENT_EVENT, reopen);
    return () => window.removeEventListener(OPEN_CONSENT_EVENT, reopen);
  }, []);

  function choose(a: boolean, m: boolean) {
    saveConsent(a, m);
    setOpen(false);
    setDetails(false);
  }

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label="Zgoda na pliki cookies"
      className="fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-[60] mx-auto max-w-xl rounded-2xl border border-border bg-card p-4 text-card-foreground shadow-[0_8px_40px_rgba(0,0,0,0.25)] sm:p-5 md:inset-x-auto md:bottom-6 md:left-6 md:mx-0"
    >
      <div className="flex gap-3">
        <Cookie className="mt-0.5 h-5 w-5 shrink-0 text-teal-500" aria-hidden />
        <div className="min-w-0 text-sm leading-relaxed">
          <p className="font-semibold">Ciasteczka? Tylko za Twoją zgodą.</p>
          <p className="mt-1 text-muted-foreground">
            Niezbędne trzymają koszyk i logowanie. Za zgodą używamy też Google Analytics, żeby
            wiedzieć, które wredne kubki oglądacie najchętniej. Szczegóły w{" "}
            <Link href="/polityka-prywatnosci" className="text-primary underline underline-offset-4">
              Polityce Prywatności
            </Link>
            .
          </p>
        </div>
      </div>

      {details && (
        <div className="mt-4 space-y-1 rounded-xl border border-border bg-background/60 p-2">
          <ConsentRow
            title="Niezbędne"
            desc="Koszyk, logowanie, bezpieczeństwo. Zawsze włączone."
            checked
            disabled
          />
          <ConsentRow
            title="Analityczne"
            desc="Google Analytics 4 — zbiorcze statystyki odwiedzin."
            checked={analytics}
            onChange={setAnalytics}
          />
          <ConsentRow
            title="Marketingowe"
            desc="Dopasowanie reklam Google do Twoich zainteresowań."
            checked={marketing}
            onChange={setMarketing}
          />
        </div>
      )}

      <div className="mt-4 grid grid-cols-2 gap-2">
        {details ? (
          <button
            type="button"
            onClick={() => choose(analytics, marketing)}
            className="col-span-2 h-11 rounded-xl bg-teal-500 text-sm font-semibold text-white transition hover:bg-teal-600 active:scale-[0.98]"
          >
            Zapisz wybór
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => choose(false, false)}
          className="h-11 rounded-xl border-2 border-teal-500 text-sm font-semibold text-teal-700 transition hover:bg-teal-500/10 active:scale-[0.98] dark:text-teal-300"
        >
          Tylko niezbędne
        </button>
        <button
          type="button"
          onClick={() => choose(true, true)}
          className="h-11 rounded-xl border-2 border-teal-500 bg-teal-500 text-sm font-semibold text-white transition hover:bg-teal-600 active:scale-[0.98]"
        >
          Akceptuję wszystkie
        </button>
      </div>
      {!details && (
        <button
          type="button"
          onClick={() => setDetails(true)}
          className="mt-2 w-full py-1 text-center text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          Ustawienia cookies
        </button>
      )}
    </div>
  );
}

function ConsentRow({
  title,
  desc,
  checked,
  disabled = false,
  onChange,
}: {
  title: string;
  desc: string;
  checked: boolean;
  disabled?: boolean;
  onChange?: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg px-2 py-1.5">
      <div className="min-w-0">
        <p className="text-sm font-medium">{title}</p>
        <p className="text-xs text-muted-foreground">{desc}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={title}
        disabled={disabled}
        onClick={() => onChange?.(!checked)}
        className={`relative h-6 w-11 shrink-0 rounded-full transition disabled:opacity-60 ${checked ? "bg-teal-500" : "bg-muted-foreground/30"}`}
      >
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? "left-[calc(100%-1.375rem)]" : "left-0.5"}`}
        />
      </button>
    </div>
  );
}

/** Link w stopce: ponownie otwiera baner. */
export function CookieSettingsButton({ className = "" }: { className?: string }) {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(OPEN_CONSENT_EVENT))}
      className={className}
    >
      Ustawienia cookies
    </button>
  );
}
