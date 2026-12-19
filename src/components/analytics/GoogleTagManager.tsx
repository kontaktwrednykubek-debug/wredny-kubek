import Script from "next/script";

/** Kontener Google Tag Manager (pomiar Google). */
const GTM_ID = "GTM-P6TP5286";

/**
 * Tag Google ładowany po hydratacji (afterInteractive), żeby nie blokował
 * renderu ani LCP. Zdarzenie `gtm.js` jest potrzebne, by w GTM odpalały się
 * wyzwalacze „Wszystkie strony”/„Inicjalizacja”.
 */
export function GoogleTagManager() {
  return (
    <>
      <Script id="gtm-init" strategy="afterInteractive">
        {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
dataLayer.push({'gtm.start': new Date().getTime(), event: 'gtm.js'});`}
      </Script>
      <Script
        id="gtm-script"
        strategy="afterInteractive"
        src={`https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`}
      />
    </>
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
