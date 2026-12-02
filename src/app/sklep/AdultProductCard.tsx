"use client";

import * as React from "react";
import Image from "next/image";
import { Lock } from "lucide-react";
import { AgeGateModal, AGE_EVENT, confirmAge, isAgeConfirmed } from "./AgeGateModal";
import { thumbUrl } from "@/lib/images";

/**
 * Owija kartę produktu dla dorosłych. Dopóki w tej sesji nie potwierdzono 18+,
 * pokazuje ROZMAZANE zdjęcie produktu z nakładką i znakiem 18+ (coś widać, ale
 * treść jest zasłonięta). Kliknięcie otwiera klauzulę 18+; po akceptacji
 * odblokowują się wszystkie kafelki naraz (event AGE_EVENT).
 */
export function AdultProductCard({
  cover,
  children,
}: {
  cover?: string | null;
  children: React.ReactNode;
}) {
  const [confirmed, setConfirmed] = React.useState(false);
  const [showModal, setShowModal] = React.useState(false);

  React.useEffect(() => {
    setConfirmed(isAgeConfirmed());
    const onConfirmed = () => setConfirmed(true);
    window.addEventListener(AGE_EVENT, onConfirmed);
    return () => window.removeEventListener(AGE_EVENT, onConfirmed);
  }, []);

  if (confirmed) return <>{children}</>;

  return (
    <>
      <button
        type="button"
        onClick={() => setShowModal(true)}
        className="group flex min-w-0 flex-col overflow-hidden rounded-xl sm:rounded-2xl border border-border bg-card text-left transition hover:border-amber-500 hover:shadow-md"
      >
        <div className="relative aspect-square overflow-hidden bg-muted">
          {cover ? (
            <Image
              src={thumbUrl(cover)}
              alt=""
              fill
              unoptimized
              aria-hidden
              className="scale-110 object-cover blur-[4px]"
            />
          ) : null}
          {/* Nakładka przyciemniająca + znak 18+ */}
          <div className="absolute inset-0 bg-black/30" />
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-black/40 backdrop-blur-sm sm:h-14 sm:w-14">
              <Lock className="h-5 w-5 sm:h-7 sm:w-7" />
            </div>
            <span className="text-xl font-extrabold drop-shadow sm:text-2xl">18+</span>
          </div>
        </div>
        <div className="p-2.5 sm:p-4">
          <p className="text-sm font-semibold leading-snug sm:text-base">Treści dla dorosłych</p>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            Kliknij i potwierdź wiek, aby zobaczyć ten produkt.
          </p>
        </div>
      </button>

      {showModal && (
        <AgeGateModal
          onAccept={() => {
            confirmAge();
            setShowModal(false);
          }}
          onDecline={() => setShowModal(false)}
        />
      )}
    </>
  );
}
