import Script from "next/script";
import { CONSENT_STORAGE_KEY } from "./consent";

/** Kontener Google Tag Manager (pomiar Google). */
const GTM_ID = "GTM-P6TP5286";

/**
 * Tag Google ładowany po hydratacji (afterInteractive), żeby nie blokował
 * renderu ani LCP.
 *
 * Kolejność ma znaczenie (Consent Mode v2): najpierw domyślnie „brak zgody”
 * (albo zapisany wcześniej wybór z banera), dopiero potem wczytujemy gtm.js.
 * Dlatego gtm.js wstawiamy z tego samego skryptu, a nie osobnym <Script>.
 * Zdarzenie `gtm.js` jest potrzebne, by w GTM odpalały się wyzwalacze.
 */
export function GoogleTagManager() {
  return (
    <Script id="gtm-init" strategy="afterInteractive">
      {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
var c = null;
try { c = JSON.parse(localStorage.getItem(${JSON.stringify(CONSENT_STORAGE_KEY)}) || "null"); } catch (e) {}
var a = c && c.analytics ? "granted" : "denied";
var m = c && c.marketing ? "granted" : "denied";
gtag('consent', 'default', {
  analytics_storage: a,
  ad_storage: m,
  ad_user_data: m,
  ad_personalization: m,
  functionality_storage: 'granted',
  security_storage: 'granted',
  wait_for_update: 500
});
gtag('set', 'ads_data_redaction', m === 'denied');
gtag('js', new Date());
dataLayer.push({'gtm.start': new Date().getTime(), event: 'gtm.js'});
var s = document.createElement('script');
s.async = true;
s.src = 'https://www.googletagmanager.com/gtm.js?id=${GTM_ID}';
document.head.appendChild(s);`}
    </Script>
  );
}

/** Wersja dla przeglądarek bez JavaScriptu (zalecana przez Google, zaraz po <body>). */
export function GoogleTagManagerNoScript() {
  return (
    <noscript>
      <iframe
        src={`https://www.googletagmanager.com/ns.html?id=${GTM_ID}`}
        height="0"
        width="0"
        style={{ display: "none", visibility: "hidden" }}
      />
    </noscript>
  );
}
