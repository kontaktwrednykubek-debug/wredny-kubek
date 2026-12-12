"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import type { LottieRefCurrentProps } from "lottie-react";
import mugAnimation from "../../public/splash-mug.json";

// lottie-web sięga do `document` przy imporcie — ładujemy tylko w przeglądarce.
const Lottie = dynamic(() => import("lottie-react"), { ssr: false });

const DURATION_MS = 2500;
const FADE_MS = 400;

/**
 * Ekran powitalny przy każdym uruchomieniu (pełne wczytanie strony / start PWA).
 * Renderowany już po stronie serwera, więc zakrywa stronę od pierwszej klatki.
 * Pasek postępu i znikanie są w czystym CSS — splash zniknie nawet bez JS.
 * Przy nawigacji wewnątrz aplikacji layout się nie montuje ponownie, więc
 * splash nie pojawia się przy przechodzeniu między podstronami.
 */
export function SplashScreen() {
  const [mounted, setMounted] = React.useState(true);
  const lottieRef = React.useRef<LottieRefCurrentProps | null>(null);

  React.useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const unlock = setTimeout(() => {
      document.body.style.overflow = prevOverflow;
    }, DURATION_MS);
    const unmount = setTimeout(() => setMounted(false), DURATION_MS + FADE_MS + 50);
    return () => {
      clearTimeout(unlock);
      clearTimeout(unmount);
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  if (!mounted) return null;

  return (
    <div
      className="wk-splash fixed inset-0 z-[200] flex flex-col items-center justify-center px-8"
      style={{ backgroundColor: "#f5f2eb" }}
      role="status"
      aria-label="Wczytywanie WrednyKubek"
    >
      <div className="flex w-full max-w-[320px] flex-col items-center">
        <div className="h-44 w-44 sm:h-52 sm:w-52">
          <Lottie
            animationData={mugAnimation}
            loop={false}
            autoplay
            // Animacja trwa 3 s — przyspieszamy, żeby skończyła się razem ze splashem.
            lottieRef={lottieRef}
            onDOMLoaded={() => lottieRef.current?.setSpeed(1.25)}
            style={{ width: "100%", height: "100%" }}
          />
        </div>

        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/wk-logo-light.webp"
          alt="WrednyKubek"
          width={640}
          height={192}
          className="wk-splash-logo -mt-4 h-auto w-56 sm:w-64"
        />

        <div className="mt-8 h-1.5 w-full max-w-[220px] overflow-hidden rounded-full bg-[#00b8af]/15">
          <div className="wk-splash-bar h-full rounded-full bg-[#00b8af]" />
        </div>
      </div>
    </div>
  );
}
