"use client";

import * as React from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ShoppingCart, Check, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCart } from "@/features/cart/useCart";
import { FreeShippingProgress } from "@/features/cart/FreeShippingProgress";
import { formatPrice } from "@/lib/utils";
import { SaleBadge, salePercent } from "@/components/SaleBadge";
import { DESIGN_VERSION_EVENT, type DesignVersionEventDetail } from "./ProductGalleryClient";
import type { PromoCodePrice } from "@/lib/promo";
import { PromoPrice } from "@/components/promo/PromoPrice";

type Variant = {
  id: string;
  name: string;
  imageUrl: string;
  sortOrder: number;
  stockCount: number;
  priceGrosze?: number | null; // cena custom wariantu; null = cena bazowa
  materials?: string[]; // specyfikacja: z czego wykonany
  extraInfo?: string[]; // specyfikacja: informacje dodatkowe
  description?: string | null; // krótki opis koloru (pod kafelkami)
};

type DesignVersion = { id: string; name: string; imageUrl: string; images: string[] };

/** Pojemność w ml z tekstu („biały 330 ml” → 330, „450 ml” → 450); null gdy brak. */
function mlOf(text: string | null | undefined): number | null {
  const m = text?.match(/(\d{2,4})\s*ml/i);
  return m ? Number(m[1]) : null;
}

/**
 * Kolory pasujące do wybranej pojemności — pojemność jest w nazwie koloru
 * („coffee czarny 330 ml”). Kolor bez pojemności w nazwie (np. „Outlet…”)
 * liczy się jako najmniejsza pojemność produktu (330 ml).
 */
function variantsForCapacity(
  list: Variant[],
  capacity: string | null,
  smallestCapacity: string | null,
): Variant[] {
  const ml = mlOf(capacity);
  if (ml == null) return list;
  const fallbackMl = mlOf(smallestCapacity);
  return list.filter((v) => (mlOf(v.name) ?? fallbackMl) === ml);
}

export function BuyNowSection({
  slug,
  title,
  priceGrosze,
  salePriceGrosze = null,
  cover,
  showVariantStock,
  capacities = [],
  designs = [],
  baseStock = null,
  promoCode = null,
  isBox = false,
}: {
  slug: string;
  title: string;
  priceGrosze: number;
  salePriceGrosze?: number | null;
  cover: string | null;
  showVariantStock: boolean;
  capacities?: string[];
  designs?: DesignVersion[];
  baseStock?: number | null;
  promoCode?: PromoCodePrice | null;
  /** Wredny Boks — wysyłka wliczona w cenę (osobna przesyłka). */
  isBox?: boolean;
}) {
  const router = useRouter();
  const add = useCart((state) => state.add);
  const [variants, setVariants] = React.useState<Variant[]>([]);
  const [color, setColor] = React.useState<string | null>(null);
  // Pojemności od najmniejszej; domyślnie zaznaczona najmniejsza.
  const sortedCapacities = React.useMemo(
    () => [...capacities].sort((a, b) => (mlOf(a) ?? 0) - (mlOf(b) ?? 0)),
    [capacities],
  );
  const [capacity, setCapacity] = React.useState<string | null>(sortedCapacities[0] ?? null);
  const [designId, setDesignId] = React.useState<string | null>(designs[0]?.id ?? null);
  const selectedDesign = designs.find((d) => d.id === designId) ?? null;

  function selectDesign(d: DesignVersion) {
    setDesignId(d.id);
    // Galeria (osobny komponent) przełącza się na zdjęcia wybranej wersji.
    window.dispatchEvent(
      new CustomEvent<DesignVersionEventDetail>(DESIGN_VERSION_EVENT, {
        detail: { slug, images: [d.imageUrl, ...(d.images ?? [])] },
      }),
    );
  }
  const [qty, setQty] = React.useState(1);
  const [added, setAdded] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(true);

  // Fetch variants from API
  const fetchVariants = React.useCallback(async () => {
    try {
      const res = await fetch(`/api/shop-products/${slug}/variants`);
      if (res.ok) {
        const data = await res.json();
        setVariants(data.variants || []);
      }
    } catch (err) {
      console.error("Failed to fetch variants:", err);
    } finally {
      setIsLoading(false);
    }
  }, [slug]);

  React.useEffect(() => {
    fetchVariants();
  }, [fetchVariants]);
  
  // Listen for variants refresh event
  React.useEffect(() => {
    const handleRefresh = (event: CustomEvent) => {
      if (event.detail.slug === slug) {
        fetchVariants();
      }
    };
    
    window.addEventListener('variants-refresh', handleRefresh as EventListener);
    return () => {
      window.removeEventListener('variants-refresh', handleRefresh as EventListener);
    };
  }, [slug, fetchVariants]);
  
  // Czy produkt w ogóle ma warianty kolorów. Bez nich kupujemy bez wyboru koloru.
  const hasColorVariants = variants.length > 0;
  // Kolory bez stanu są ukryte — wrócą same, gdy admin uzupełni stan.
  const inStockVariants = React.useMemo(
    () => variants.filter((v) => v.stockCount > 0),
    [variants],
  );
  const allSoldOut = hasColorVariants && inStockVariants.length === 0;
  // Pojemności, w których jest choć jeden kolor na stanie (gdy wszystko
  // wyprzedane — pokazujemy wszystkie, żeby było widać, co wróci).
  const availableCapacities = React.useMemo(() => {
    if (!hasColorVariants) return sortedCapacities;
    const avail = sortedCapacities.filter(
      (cap) => variantsForCapacity(inStockVariants, cap, sortedCapacities[0] ?? null).length > 0,
    );
    return avail.length ? avail : sortedCapacities;
  }, [hasColorVariants, sortedCapacities, inStockVariants]);
  // Gdy wybrana pojemność nie ma kolorów na stanie — przełącz na pierwszą dostępną.
  React.useEffect(() => {
    if (capacity && !availableCapacities.includes(capacity)) {
      setCapacity(availableCapacities[0] ?? null);
    }
  }, [capacity, availableCapacities]);
  // Kafelki kolorów: tylko na stanie i tylko dla wybranej pojemności.
  const visibleVariants = variantsForCapacity(inStockVariants, capacity, sortedCapacities[0] ?? null);

  // Auto-wybór koloru: pierwszy widoczny. Po zmianie pojemności kolor się podmienia.
  React.useEffect(() => {
    if (variants.length === 0) return;
    const visible = variantsForCapacity(inStockVariants, capacity, sortedCapacities[0] ?? null);
    if (color && visible.some((v) => v.id === color)) return;
    setColor(visible[0]?.id ?? null);
  }, [variants, inStockVariants, capacity, color, sortedCapacities]);

  // maxQty ZAWSZE limituje zakup do dostępnego stanu. Dla produktu bez wariantów
  // stanem jest baseStock (pole „Ilość"); null = brak limitu.
  const maxQty = hasColorVariants
    ? (color ? (variants.find((v) => v.id === color)?.stockCount ?? 999) : 999)
    : (baseStock ?? 999);

  // Cena zależna od wybranego koloru — wariant może mieć cenę custom, inaczej cena bazowa.
  const selectedVariant = variants.find((v) => v.id === color);

  // Wyprzedane: produkt bez wariantów ze stanem 0, LUB wybrany kolor ma 0 szt.
  const isSoldOut =
    (!hasColorVariants && baseStock === 0) ||
    (hasColorVariants && (allSoldOut || (selectedVariant != null && selectedVariant.stockCount === 0)));
  // Mało sztuk (1–5): dla produktu bez wariantów (stan bazowy) lub wybranego koloru.
  // Przy wariantach pokazujemy tylko, gdy admin włączył widoczność stanu.
  const effectiveStock = hasColorVariants
    ? (showVariantStock ? selectedVariant?.stockCount ?? null : null)
    : baseStock;
  const lowStock =
    effectiveStock != null && effectiveStock > 0 && effectiveStock <= 5
      ? effectiveStock
      : null;
  // Wyprzedaż: procent obniżki liczony z ceny bazowej produktu stosuje się
  // też do wariantów z własną ceną (np. -10% obniża każdy kolor o 10%).
  const salePct = salePercent(priceGrosze, salePriceGrosze);
  // Cena wyjściowa: cena wariantu (jeśli ma własną) albo bazowa produktu.
  const regularPriceGr =
    selectedVariant?.priceGrosze != null ? selectedVariant.priceGrosze : priceGrosze;
  const effectivePriceGr =
    salePct != null
      ? Math.round((regularPriceGr * salePriceGrosze!) / priceGrosze)
      : regularPriceGr;

  const buildLabel = () => {
    const variant = variants.find(v => v.id === color);
    const parts: string[] = [title];
    if (selectedDesign) parts.push(selectedDesign.name);
    if (variant) parts.push(variant.name);
    // Pojemność dopisujemy, tylko gdy nie ma jej już w nazwie koloru.
    if (capacity && mlOf(variant?.name) == null) parts.push(capacity);
    return parts.join(" - ");
  };

  const handleAdd = (redirect = false) => {
    if (maxQty < 1) return;
    // Produkt z kolorami wymaga wyboru koloru; produkt bez wariantów — nie.
    const variant = hasColorVariants ? variants.find((v) => v.id === color) : null;
    if (hasColorVariants && !variant) return;

    // Don't set maxQty - always fetch from database to prevent race conditions
    add({
      designId: null,
      productId: `shop:${slug}`,
      unitPriceGr: effectivePriceGr,
      previewUrl: selectedDesign?.imageUrl ?? cover ?? undefined,
      label: buildLabel(),
      quantity: qty,
      // size/design rozróżniają pozycje w koszyku (inna wersja = osobna pozycja).
      variant:
        variant || capacity || selectedDesign
          ? {
              color: variant?.id,
              size: capacities.length ? capacity ?? undefined : undefined,
              design: selectedDesign?.id,
            }
          : undefined,
      // Produkt bez wariantów kolorów — brak koloru jest poprawny, koszyk go nie usuwa.
      variantOptional: !hasColorVariants,
      isBox: isBox || undefined,
    });
    if (redirect) router.push("/koszyk");
    else {
      setAdded(true);
      setTimeout(() => setAdded(false), 2000);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="animate-pulse">
          <div className="h-4 bg-muted rounded w-1/4 mb-2"></div>
          <div className="h-10 bg-muted rounded"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {isBox && (
        <div className="flex items-start gap-2.5 rounded-xl border border-fuchsia-300 bg-fuchsia-50 px-3.5 py-3 text-sm dark:border-fuchsia-800 dark:bg-fuchsia-950/30">
          <Package className="mt-0.5 h-4 w-4 shrink-0 text-fuchsia-600" />
          <p>
            <span className="font-semibold">Wredny Boks — darmowa wysyłka.</span>{" "}
            <span className="text-muted-foreground">
              Dostawa jest wliczona w cenę. Boks wysyłamy osobno, raz w miesiącu —
              inne produkty z tego samego zamówienia idą osobną paczką z normalną dostawą.
            </span>
          </p>
        </div>
      )}
      {/* Wersja graficzna — zdjęcie profilowe jako kafelek, przełącza galerię */}
      {designs.length > 0 && (
        <div>
          <p className="mb-2 text-sm font-medium">
            Wersja:{" "}
            <span className="text-muted-foreground">{selectedDesign?.name ?? ""}</span>
          </p>
          <div className="flex flex-wrap gap-3">
            {designs.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => selectDesign(d)}
                title={d.name}
                aria-label={d.name}
                aria-pressed={designId === d.id}
                className={`relative overflow-hidden rounded-lg border-2 transition-all ${
                  designId === d.id
                    ? "border-primary ring-2 ring-primary/20"
                    : "border-border hover:border-primary/50"
                }`}
              >
                <div className="relative h-14 w-14 sm:h-16 sm:w-16">
                  <Image
                    src={d.imageUrl}
                    alt={d.name}
                    fill
                    className="object-cover"
                    sizes="(max-width: 640px) 56px, 64px"
                  />
                </div>
                {designId === d.id && (
                  <div className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-primary flex items-center justify-center">
                    <Check className="h-3 w-3 text-primary-foreground" />
                  </div>
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Pojemność */}
      {capacities.length > 0 && (
        <div>
          <p className="mb-2 text-sm font-medium">
            Pojemność:{" "}
            <span className="text-muted-foreground">{capacity ?? ""}</span>
          </p>
          <div className="flex flex-wrap gap-2">
            {availableCapacities.map((cap) => (
              <button
                key={cap}
                type="button"
                onClick={() => setCapacity(cap)}
                className={`rounded-lg border-2 px-3.5 py-2 text-sm font-medium transition-all ${
                  capacity === cap
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border hover:border-primary/50"
                }`}
              >
                {cap}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Kolory kubka z obrazkami — tylko dla wybranej pojemności */}
      {visibleVariants.length > 0 && (
        <div>
          <p className="mb-2 text-sm font-medium">
            Kolor:{" "}
            <span className="text-muted-foreground">
              {variants.find((c) => c.id === color)?.name ?? ""}
            </span>
            {color && (() => {
              const variant = variants.find(v => v.id === color);
              if (!variant) return null;
              // „Brak na stanie" pokazujemy zawsze; liczbę sztuk tylko gdy admin włączył.
              if (variant.stockCount > 0 && !showVariantStock) return null;
              return (
                <span className={`ml-2 text-xs font-normal ${
                  variant.stockCount === 0 ? "text-destructive" : "text-muted-foreground"
                }`}>
                  {variant.stockCount === 0 ? "— brak na stanie" : `— ${variant.stockCount} szt. dostępnych`}
                </span>
              );
            })()}
          </p>
          <div className="flex flex-wrap gap-3">
            {visibleVariants.map((c) => {
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setColor(c.id)}
                  title={c.name}
                  aria-label={c.name}
                  aria-pressed={color === c.id}
                  className={`relative overflow-hidden rounded-lg border-2 transition-all ${
                    color === c.id
                      ? "border-primary ring-2 ring-primary/20"
                      : "border-border hover:border-primary/50"
                  }`}
                >
                  <div className="relative h-12 w-12 sm:h-16 sm:w-16">
                    <Image
                      src={c.imageUrl}
                      alt={c.name}
                      fill
                      className="object-cover"
                      sizes="(max-width: 640px) 48px, 64px"
                    />
                  </div>
                  {color === c.id && (
                    <div className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-primary flex items-center justify-center">
                      <Check className="h-3 w-3 text-primary-foreground" />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Krótki opis wybranego koloru — między kafelkami a specyfikacją */}
      {selectedVariant?.description && (
        <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
          {selectedVariant.description}
        </p>
      )}

      {/* Specyfikacja wybranego koloru — zmienia się wraz z wariantem */}
      {selectedVariant &&
        ((selectedVariant.materials?.length ?? 0) > 0 ||
          (selectedVariant.extraInfo?.length ?? 0) > 0) && (
          <div className="rounded-xl border border-border bg-muted/30 p-4">
            <p className="mb-2 text-sm font-semibold">Specyfikacja produktu</p>
            <dl className="space-y-2 text-sm">
              {(selectedVariant.materials?.length ?? 0) > 0 && (
                <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-2">
                  <dt className="shrink-0 font-medium text-muted-foreground sm:w-40">
                    Materiał wykonania
                  </dt>
                  <dd className="text-foreground">
                    {selectedVariant.materials!.join(", ")}
                  </dd>
                </div>
              )}
              {(selectedVariant.extraInfo?.length ?? 0) > 0 && (
                <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-2">
                  <dt className="shrink-0 font-medium text-muted-foreground sm:w-40">
                    Informacje dodatkowe
                  </dt>
                  <dd className="text-foreground">
                    {selectedVariant.extraInfo!.join(", ")}
                  </dd>
                </div>
              )}
            </dl>
          </div>
        )}

      {/* Ilość */}
      <div className="space-y-2">
        <p className="text-sm font-medium">Ilość:</p>
        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={qty <= 1}
            onClick={() => setQty(Math.max(1, qty - 1))}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-background hover:bg-muted disabled:opacity-50"
          >
            -
          </button>
          <span className="w-12 text-center font-medium">{qty}</span>
          <button
            type="button"
            disabled={qty >= maxQty}
            onClick={() => setQty(Math.min(maxQty, qty + 1))}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-background hover:bg-muted disabled:opacity-50"
          >
            +
          </button>
          {showVariantStock && maxQty < 999 && (
            <span className="text-xs text-muted-foreground">
              (max: {maxQty} szt.)
            </span>
          )}
        </div>
      </div>

      {/* Cena (aktualizuje się przy wyborze koloru) */}
      <div className="flex items-center gap-3">
        {promoCode ? (
          <PromoPrice regularGr={effectivePriceGr} promo={promoCode} />
        ) : salePct != null ? (
          <>
            <span className="flex items-baseline gap-2">
              <span className="text-lg text-muted-foreground line-through">
                {formatPrice(regularPriceGr)}
              </span>
              <span className="text-3xl font-extrabold text-rose-600">
                {formatPrice(effectivePriceGr)}
              </span>
            </span>
            <SaleBadge percent={salePct} size="sm" />
          </>
        ) : (
          <span className="text-3xl font-extrabold text-primary">
            {formatPrice(effectivePriceGr)}
          </span>
        )}
        {selectedVariant?.priceGrosze != null && selectedVariant.priceGrosze !== priceGrosze && (
          <span className="text-sm text-muted-foreground">
            (kolor: {selectedVariant.name})
          </span>
        )}
      </div>

      {/* Mało sztuk — zachęta do szybkiego zakupu */}
      {lowStock != null && (
        <p className="flex items-center gap-1.5 text-sm font-semibold text-amber-600">
          <Package className="h-4 w-4 shrink-0" />
          {lowStock === 1
            ? "Ostatnia sztuka — albo teraz, albo nigdy! 🔥"
            : `Zostały tylko ${lowStock} szt. — ktoś już sięga po swój kubek… ⏳`}
        </p>
      )}

      {/* Wyprzedane — blokujemy zakup i pokazujemy „wredny", ale miły komunikat */}
      {isSoldOut ? (
        <div className="rounded-2xl border-2 border-dashed border-primary/40 bg-primary/5 p-5 text-center">
          <p className="text-base font-extrabold text-primary">
            Ktoś nie mógł się oprzeć i zgarnął ostatnią sztukę — zaraz wracamy! 🫣
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {hasColorVariants
              ? "Ten kolor właśnie się wyprzedał — wybierz inny powyżej albo "
              : "Ten kubek chwilowo zniknął z półki — "}
            <a href="/kontakt" className="font-semibold text-primary underline underline-offset-2">
              napisz do nas
            </a>
            , damy znać, gdy wróci na stan.
          </p>
        </div>
      ) : (
        /* Przyciski */
        <div className="flex gap-3">
          <Button
            size="lg"
            onClick={() => handleAdd(false)}
            disabled={(hasColorVariants && !color) || maxQty === 0}
            className="flex-1"
          >
            <ShoppingCart className="h-4 w-4" />
            {added ? "Dodano!" : "Do koszyka"}
          </Button>
          <Button
            size="lg"
            onClick={() => handleAdd(true)}
            disabled={(hasColorVariants && !color) || maxQty === 0}
            variant="outline"
            className="flex-1"
          >
            Kup teraz
          </Button>
        </div>
      )}

      {/* Ile brakuje do darmowej dostawy — widoczne, gdy w koszyku coś jest */}
      <FreeShippingProgress />
    </div>
  );
}
