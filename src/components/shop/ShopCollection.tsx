"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, Play, Volume2, VolumeX } from "lucide-react";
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
  const tiktokRef = React.useRef<HTMLIFrameElement>(null);
  const boxRef = React.useRef<HTMLDivElement>(null);
  const [muted, setMuted] = React.useState(true);
  const visibleRef = React.useRef(false);

  const current = selected >= 0 ? data.products[selected] : null;
  const showMedia = !current && hasMedia;
  const fallback = !current && !hasMedia ? data.products[0] : null;
  const shown = current ?? fallback;
  // Film i TikTok są pionowe → pionowe okienko 9:16. Zdjęcia → kwadrat.
  const isMotion = Boolean(data.video || data.tiktokId);
  const playingTikTok = showMedia && Boolean(data.tiktokId);
  const playingVideo = showMedia && !data.tiktokId && Boolean(data.video);

  /** Polecenie dla odtwarzacza TikToka (play, pause, mute, unMute). */
  const tiktok = React.useCallback((type: string) => {
    tiktokRef.current?.contentWindow?.postMessage({ type, "x-tiktok-player": true }, "*");
  }, []);

  // Film gra tylko, gdy kontener jest widoczny na ekranie.
  React.useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        visibleRef.current = entry.isIntersecting;
        const v = videoRef.current;
        if (entry.isIntersecting) {
          v?.play().catch(() => {});
          tiktok("play");
        } else {
          v?.pause();
          tiktok("pause");
        }
      },
      { threshold: 0.5 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [selected, tiktok]);

  // Odtwarzacz TikToka gotowy → włącz, jeśli kontener jest na ekranie.
  React.useEffect(() => {
    if (!playingTikTok) return;
    function onMsg(e: MessageEvent) {
      if (!String(e.origin).includes("tiktok.com")) return;
      const d = e.data as { type?: string; value?: unknown } | null;
      if (d?.type === "onPlayerReady") {
        if (!muted) tiktok("unMute");
        if (visibleRef.current) tiktok("play");
      }
      if (d?.type === "onMute" && typeof d.value === "boolean") setMuted(d.value);
    }
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, [playingTikTok, muted, tiktok]);

  function toggleSound(e: React.MouseEvent) {
    e.stopPropagation();
    const next = !muted;
    setMuted(next);
    if (videoRef.current) {
      videoRef.current.muted = next;
      if (!next) videoRef.current.play().catch(() => {});
    }
    tiktok(next ? "mute" : "unMute");
  }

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

        {/* Duże okienko: pionowe dla filmu, kwadratowe dla zdjęć */}
        <div
          ref={boxRef}
          role="link"
          tabIndex={0}
          onClick={onBigClick}
          onKeyDown={(e) => e.key === "Enter" && onBigClick()}
          className={cn(
            "relative mx-auto w-full cursor-pointer overflow-hidden rounded-2xl bg-card",
            isMotion ? "aspect-[9/16]" : "aspect-square max-w-[560px]",
          )}
          // Pionowe okienko nie wyższe niż ~72% ekranu, wyśrodkowane.
          style={isMotion ? { maxWidth: "min(100%, calc(72svh * 9 / 16))" } : undefined}
          aria-label={shown ? `Przejdź do: ${shown.title}` : `Zobacz kolekcję ${data.title}`}
        >
          {playingTikTok ? (
            // Odtwarzacz klikalny: nowi klienci z UE muszą najpierw zaakceptować
            // cookies TikToka w samym odtwarzaczu, inaczej film się nie włączy.
            <iframe
              key={data.tiktokId}
              ref={tiktokRef}
              src={tiktokPlayerUrl(data.tiktokId!)}
              title={data.title}
              allow="autoplay; encrypted-media; fullscreen"
              className="absolute inset-0 h-full w-full border-0"
            />
          ) : playingVideo ? (
            <video
              key="video"
              ref={videoRef}
              src={data.video}
              poster={data.image}
              muted={muted}
              autoPlay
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
              className={cn(
                "wk-fade-in h-full w-full",
                // Kwadratowe zdjęcie produktu w pionowym okienku — całe, bez przycinania.
                isMotion ? "object-contain" : "object-cover",
              )}
            />
          ) : null}

          {(playingTikTok || playingVideo) && (
            <button
              type="button"
              onClick={toggleSound}
              aria-label={muted ? "Włącz dźwięk" : "Wycisz"}
              className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full bg-black/60 px-3 py-2 text-xs font-semibold text-white backdrop-blur-sm"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              {muted ? "Włącz dźwięk" : "Wycisz"}
            </button>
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
