/** Zgody na cookies (baner). Bez "use client" — używane też w skrypcie GTM. */
export const CONSENT_STORAGE_KEY = "wk-cookie-consent";

/** Zdarzenie: ponownie otwórz baner (link „Ustawienia cookies” w stopce). */
export const OPEN_CONSENT_EVENT = "wk-open-cookie-settings";

export type CookieConsent = {
  analytics: boolean;
  marketing: boolean;
  /** Data wyboru (ISO) — do udokumentowania zgody. */
  date: string;
  v: 1;
};

export function readConsent(): CookieConsent | null {
  try {
    const c = JSON.parse(localStorage.getItem(CONSENT_STORAGE_KEY) ?? "null");
    return c && c.v === 1 ? (c as CookieConsent) : null;
  } catch {
    return null;
  }
}

type Gtag = (...args: unknown[]) => void;

/** Zapisuje wybór i przekazuje go do Google (Consent Mode v2). */
export function saveConsent(analytics: boolean, marketing: boolean) {
  const consent: CookieConsent = { analytics, marketing, date: new Date().toISOString(), v: 1 };
  try {
    localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(consent));
  } catch {}

  const w = window as unknown as { dataLayer?: unknown[]; gtag?: Gtag };
  w.dataLayer = w.dataLayer || [];
  const gtag: Gtag =
    w.gtag ??
    function () {
      // eslint-disable-next-line prefer-rest-params
      w.dataLayer!.push(arguments);
    };
  const a = analytics ? "granted" : "denied";
  const m = marketing ? "granted" : "denied";
  gtag("consent", "update", {
    analytics_storage: a,
    ad_storage: m,
    ad_user_data: m,
    ad_personalization: m,
  });
  w.dataLayer.push({ event: "cookie_consent_update", analytics, marketing });

  // Cofnięcie zgody: usuń zapisane już ciasteczka Google Analytics.
  if (!analytics) removeGaCookies();
}

function removeGaCookies() {
  const host = location.hostname;
  const domains = ["", host, `.${host}`, `.${host.replace(/^www\./, "")}`];
  document.cookie
    .split(";")
    .map((c) => c.split("=")[0].trim())
    .filter((name) => name === "_ga" || name.startsWith("_ga_") || name === "_gid")
    .forEach((name) => {
      for (const d of domains) {
        document.cookie = `${name}=; Max-Age=0; path=/${d ? `; domain=${d}` : ""}`;
      }
    });
}
