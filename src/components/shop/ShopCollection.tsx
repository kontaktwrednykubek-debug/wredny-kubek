"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, Play } from "lucide-react";
import { cn, formatPrice } from "@/lib/utils";
import { tiktokPlayerUrl } from "@/lib/shopCollections";

export type CollectionProduct = {
  slug: string;
  title: string;
  image: string | null;
  thumb: string | null;
  priceGrosze: number;
  salePriceGrosze: number | null;
};

export type ShopCollectionData = {
  id: string;
  title: string;
  subtitle?: string;
  href: string;
  /** Główny kwadrat: film (mp4/webm) albo zdjęcie. */
  video?: string;
  image?: string;
  /** Numer filmu TikTok — gra w odtwarzaczu TikToka przyciętym do kwadratu. */
  tiktokId?: string;
  products: CollectionProduct[];
};

/**
 * Kontener kolekcji wplatany między kafelki sklepu (tylko telefon i tablet).
 * Duży kwadrat z filmem/zdjęciem + przewijany pasek produktów pod spodem.
 * 1. klik w mały kafelek → podgląd na dużym kwadracie (bez przejścia).
 * 2. klik w duży kwadrat → strona produktu (albo kategorii, gdy gra film).
 */
export function ShopCollection({
  data,
  forceVisible = false,
}: {
  data: ShopCollectionData;
  /** Podgląd w panelu: widoczny też na szerokim ekranie. */
  forceVisible?: boolean;
}) {
  const router = useRouter();
  const hasMedia = Boolean(data.video || data.image || data.tiktokId);
  // Bez filmu/zdjęcia kolekcji na start podświetlamy pierwszy produkt.
  const [selected, setSelected] = React.useState<number>(hasMedia ? -1 : 0);
  // Zmiana obrazu kontenera (np. w podglądzie w panelu) → wróć do początku.
  React.useEffect(() => {
    setSelected(hasMedia ? -1 : 0);
  }, [hasMedia, data.video, data.image, data.tiktokId]);
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const boxRef = React.useRef<HTMLDivElement>(null);

  // Film gra tylko, gdy kontener jest widoczny na ekranie.
  React.useEffect(() => {
    const el = boxRef.current;
    const v = videoRef.current;
    if (!el || !v) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) v.play().catch(() => {});
        else v.pause();
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [selected]);

  const current = selected >= 0 ? data.products[selected] : null;
  const showMedia = !current && hasMedia;
  const fallback = !current && !hasMedia ? data.products[0] : null;
  const shown = current ?? fallback;

  function onBigClick() {
    if (shown) router.push(`/sklep/${shown.slug}`);
    else router.push(data.href);
  }

  return (
    <section
      className={cn(
        "col-span-full -mx-5 my-2 bg-muted/60 py-5",
        !forceVisible && "sm:-mx-6 sm:rounded-2xl lg:hidden",
      )}
    >
      <div className="px-5 sm:px-6">
        <div className="mb-3 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-bold leading-tight">{data.title}</h2>
            {data.subtitle && (
              <p className="mt-0.5 text-sm text-muted-foreground">{data.subtitle}</p>
            )}
          </div>
          <Link
            href={data.href}
            className="flex shrink-0 items-center text-sm font-semibold text-primary"
          >
            Zobacz wszystko <ChevronRight className="h-4 w-4" />
          </Link>
        </div>

        {/* Duży kwadrat */}
        <div
          ref={boxRef}
          role="link"
          tabIndex={0}
          onClick={onBigClick}
          onKeyDown={(e) => e.key === "Enter" && onBigClick()}
          className="relative mx-auto aspect-square w-full max-w-[560px] cursor-pointer overflow-hidden rounded-2xl bg-card"
          aria-label={shown ? `Przejdź do: ${shown.title}` : `Zobacz kolekcję ${data.title}`}
        >
          {showMedia && data.tiktokId ? (
            // Odtwarzacz TikToka jest pionowy (9:16) — powiększamy go i
            // centrujemy, żeby wypełnił kwadrat. Kliknięcia łapie nasz kontener.
            <iframe
              key={data.tiktokId}
              src={tiktokPlayerUrl(data.tiktokId)}
              title={data.title}
              allow="autoplay; encrypted-media"
              loading="lazy"
              className="pointer-events-none absolute left-0 top-1/2 h-[178%] w-full -translate-y-1/2 border-0"
            />
          ) : showMedia && data.video ? (
            <video
              key="video"
              ref={videoRef}
              src={data.video}
              poster={data.image}
              muted
              loop
              playsInline
              preload="metadata"
              className="h-full w-full object-cover"
            />
          ) : showMedia && data.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={data.image} alt={data.title} className="h-full w-full object-cover" />
          ) : shown?.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={shown.slug}
              src={shown.image}
              alt={shown.title}
              className="wk-fade-in h-full w-full object-cover"
            />
          ) : null}

          {showMedia && (data.video || data.tiktokId) && (
            <span className="absolute left-3 top-3 flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-1 text-xs font-medium text-white">
              <Play className="h-3 w-3 fill-current" /> Film
            </span>
          )}

          {shown && (
            <div className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-3 rounded-xl bg-card/95 px-3 py-2 shadow-sm">
              <div className="min-w-0">
                <p className="line-clamp-1 text-sm font-semibold">{shown.title}</p>
                <PriceLine p={shown} />
              </div>
              <span className="flex shrink-0 items-center gap-0.5 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground">
                Zobacz <ChevronRight className="h-3.5 w-3.5" />
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Pasek małych kafelków — widać ~3,5 i przewija się w bok */}
      <div className="mt-3 flex snap-x snap-mandatory gap-2.5 overflow-x-auto scroll-px-5 px-5 pb-1 [scrollbar-width:none] sm:scroll-px-6 sm:px-6 [&::-webkit-scrollbar]:hidden">
        {hasMedia && (
          <Thumb active={selected === -1} onClick={() => setSelected(-1)} label={data.title}>
            {data.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={data.image} alt="" className="h-full w-full object-cover" />
            ) : data.products[0]?.thumb ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={data.products[0].thumb} alt="" className="h-full w-full object-cover" />
            ) : (
              <div className="h-full w-full bg-primary/20" />
            )}
            {(data.video || data.tiktokId) && (
              <span className="absolute inset-0 grid place-items-center bg-black/25">
                <Play className="h-6 w-6 fill-white text-white" />
              </span>
            )}
          </Thumb>
        )}
        {data.products.map((p, i) => (
          <Thumb key={p.slug} active={selected === i} onClick={() => setSelected(i)} label={p.title}>
            {p.thumb ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.thumb} alt="" loading="lazy" className="h-full w-full object-cover" />
            ) : (
              <div className="h-full w-full bg-muted" />
            )}
          </Thumb>
        ))}
      </div>
    </section>
  );
}

function Thumb({
  active,
  onClick,
  label,
  children,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Pokaż: ${label}`}
      aria-pressed={active}
      className={cn(
        "relative aspect-square w-[26%] shrink-0 snap-start overflow-hidden rounded-xl bg-card ring-2 ring-offset-2 ring-offset-muted transition sm:w-[22%]",
        active ? "ring-primary" : "ring-transparent",
      )}
    >
      {children}
    </button>
  );
}

function PriceLine({ p }: { p: CollectionProduct }) {
  if (p.salePriceGrosze != null) {
    return (
      <p className="text-sm">
        <span className="font-bold text-rose-600">{formatPrice(p.salePriceGrosze)}</span>{" "}
        <span className="text-xs text-muted-foreground line-through">
          {formatPrice(p.priceGrosze)}
        </span>
      </p>
    );
  }
  return <p className="text-sm font-bold text-primary">{formatPrice(p.priceGrosze)}</p>;
}
