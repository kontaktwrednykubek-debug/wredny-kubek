import * as React from "react";
import { fetchPinnedSlugs, sortPinnedFirst } from "@/lib/pinned";
import Link from "next/link";
import { ReviewsLink } from "@/features/reviews/ReviewsLink";
import { ShopSearch } from "./ShopSearch";
import { parseShopSort, type FilterIndexItem } from "./shopSort";
import Image from "next/image";

import type { Metadata } from "next";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatPrice } from "@/lib/utils";
import { ShopFilters, type Category } from "./ShopFilters";
import { WishlistButton } from "@/components/WishlistButton";
import { SaleBadge, salePercent } from "@/components/SaleBadge";
import { AgeGate } from "./AgeGate";
import { AdultProductCard } from "./AdultProductCard";
import { thumbUrl } from "@/lib/images";
import { ShopCollection, type ShopCollectionData } from "@/components/shop/ShopCollection";
import { DEFAULT_EVERY_N, tiktokVideoId, withFeaturedFirst, type ShopCollectionRow } from "@/lib/shopCollections";
import { CategoryRichText, parseFaq, stripMarkdown } from "@/lib/categorySeo";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://wrednykubek.pl").replace(/\/$/, "");

/**
 * Etykieta ceny na kafelku: zakres od najtańszego do najdroższego wariantu
 * (np. "35 zł – 45 zł"). Gdy wszystkie ceny równe → jedna kwota.
 */
function priceLabel(base: number, variants: unknown): string {
  const cupColors = ((variants as { cupColors?: { priceGrosze?: number | null }[] } | null)
    ?.cupColors) ?? [];
  const prices = cupColors.length
    ? cupColors.map((c) => (c.priceGrosze != null ? c.priceGrosze : base))
    : [base];
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  return min === max ? formatPrice(min) : `${formatPrice(min)}–${formatPrice(max)}`;
}

/** Metadane dla strony kategorii (czysty adres /sklep/kategoria/<slug>). */
export async function categoryMetadata(slug: string): Promise<Metadata> {
  const supabase = createSupabaseServerClient();
  const { data: cat } = await supabase
    .from("categories")
    // "*" — kolumny SEO (meta_title, seo_h1, faq) mogą jeszcze nie istnieć.
    .select("*")
    .eq("slug", slug)
    .maybeSingle();
  if (!cat) return { title: "Sklep" };
  const metaTitle = (cat.meta_title as string | null)?.trim() || null;
  const desc =
    (cat.meta_description as string | null) ||
    (cat.description as string | null) ||
    undefined;
  const imgUrl = cat.image_url as string | null;
  return {
    // Własny meta title zawiera już markę — bez doklejania szablonu z layoutu.
    title: metaTitle ? { absolute: metaTitle } : `${cat.name as string} | Sklep`,
    description: desc,
    alternates: { canonical: `/sklep/kategoria/${slug}` },
    openGraph: {
      title: metaTitle ?? `${cat.name as string} | Sklep`,
      description: desc,
      url: `/sklep/kategoria/${slug}`,
      images: imgUrl ? [imgUrl] : undefined,
    },
  };
}

/** Małe litery, bez polskich znaków i interpunkcji — do porównań w wyszukiwarce. */
function normalizeSearch(s: string): string {
  return s
    .toLowerCase()
    .replace(/ł/g, "l")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .trim();
}

export type ShopSearchParams = {
  minPrice?: string;
  maxPrice?: string;
  q?: string;
  /** Sortowanie z panelu filtrów (brak = polecane). */
  sort?: string;
  /** "1" = tylko produkty w promocji. */
  promo?: string;
};

/**
 * Wspólny widok sklepu. `category` pochodzi z czystego adresu
 * (/sklep/kategoria/<slug>) albo jest null dla /sklep (wszystkie produkty).
 */
export async function ShopView({
  category,
  searchParams,
}: {
  category: string | null;
  searchParams?: ShopSearchParams;
}) {
  const supabase = createSupabaseServerClient();

  const { data: { user } } = await supabase.auth.getUser();

  const sortKey = parseShopSort(searchParams?.sort);
  const promoOnly = searchParams?.promo === "1";
  // Kontenery kolekcji rozbijałyby posortowaną/odfiltrowaną listę — tylko
  // dla „gołego” /sklep.
  const showCollections =
    !category &&
    !searchParams?.q &&
    sortKey === "polecane" &&
    !promoOnly &&
    !searchParams?.minPrice &&
    !searchParams?.maxPrice;
  const [categoriesRes, allRangeRes, productsRes, wishlistRes, pinnedSlugs, collectionsRes, collectionSettingsRes] = await Promise.all([
    supabase
      .from("categories")
      .select("*")
      .neq("is_visible", false)
      .order("sort_order", { ascending: true }),
    supabase
      .from("shop_products")
      .select("price_grosze, sale_price_grosze")
      .eq("is_published", true),
    supabase
      .from("shop_products")
      .select(
        "slug, title, price_grosze, sale_price_grosze, images, rating, reviews_count, category, categories, variants, specs, tags, sold_count, created_at",
      )
      .eq("is_published", true)
      .order("created_at", { ascending: false }),
    user
      ? supabase.from("wishlists").select("product_slug").eq("user_id", user.id)
      : Promise.resolve({ data: [] }),
    fetchPinnedSlugs(supabase),
    // Kontenery kolekcji (panel → Kontenery w sklepie). Brak tabeli = brak kontenerów.
    showCollections
      ? supabase
          .from("shop_collections")
          .select("*")
          .eq("active", true)
          .order("sort_order", { ascending: true })
          .order("created_at", { ascending: true })
      : Promise.resolve({ data: [] }),
    showCollections
      ? supabase.from("shop_collection_settings").select("every_n").eq("id", 1).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const savedSlugs = new Set((wishlistRes.data ?? []).map((w: { product_slug: string }) => w.product_slug));
  const categories: Category[] = (categoriesRes.data ?? []) as Category[];

  // Zbiór slugów kategorii 18+ (flaga is_adult lub nazwa/slug; dziecko kategorii
  // dla dorosłych też jest 18+). Produkt z taką kategorią będzie blokowany.
  type CatAdultRow = Category & { is_adult?: boolean; parent_id?: string | null };
  const isAdultCat = (c?: CatAdultRow | null) =>
    !!c && (c.is_adult === true || /18\+?|wulgar|doros/i.test(`${c.slug ?? ""} ${c.name ?? ""}`));
  const adultCatSlugs = new Set<string>();
  (categories as CatAdultRow[]).forEach((c) => {
    const parent = c.parent_id ? (categories as CatAdultRow[]).find((x) => x.id === c.parent_id) : null;
    if (isAdultCat(c) || isAdultCat(parent)) adultCatSlugs.add(c.slug);
  });

  // Przypięte produkty zawsze na górze, nowości pod nimi.
  const allProducts = sortPinnedFirst(productsRes.data ?? [], pinnedSlugs);
  // Zakres suwaka liczony z cen efektywnych (po obniżce) — inaczej produkt
  // przeceniony poniżej najtańszej ceny bazowej wypadałby poza domyślny filtr.
  const prices = (allRangeRes.data ?? []).map(
    (p) =>
      (p.sale_price_grosze as number | null) ?? (p.price_grosze as number) ?? 0,
  );
  const globalMinGr = prices.length ? Math.min(...prices) : 0;
  const globalMaxGr = prices.length ? Math.max(...prices) : 50000;

  const selectedCategory = category ?? null;
  // Każde słowo musi pasować do tytułu lub tagów; bez polskich znaków
  // („wkurwiac” znajdzie „WKURWIAĆ”).
  const searchWords = normalizeSearch(searchParams?.q ?? "").split(/\s+/).filter(Boolean);
  const selectedMinGr = searchParams?.minPrice
    ? parseInt(searchParams.minPrice, 10) || globalMinGr
    : globalMinGr;
  const selectedMaxGr = searchParams?.maxPrice
    ? parseInt(searchParams.maxPrice, 10) || globalMaxGr
    : globalMaxGr;

  // Filtrowanie po stronie serwera. Dla kategorii rodzica włączamy też dzieci.
  const childSlugs: Set<string> = new Set();
  if (selectedCategory) {
    const parentCat = categories.find((c) => c.slug === selectedCategory);
    if (parentCat) {
      childSlugs.add(parentCat.slug);
      categories
        .filter((c) => c.parent_id === parentCat.id)
        .forEach((c) => childSlugs.add(c.slug));
    }
  }

  // Etap 1: stan magazynowy + wyszukiwarka. Na tej liście panel filtrów
  // liczy na żywo „Filtruj (N)”, a etap 2 dokłada cenę/kategorię/promocję.
  const baseProducts = allProducts.filter((p) => {
    // Ukryj wyprzedane produkty BEZ wariantu koloru (stan bazowy
    // specs["Ilość"] === 0). Produkty z kolorami mają stan per wariant i tu
    // ich nie filtrujemy. Brak/niepoprawny „Ilość" = brak limitu (pokaż).
    const pVariants = (p.variants as { cupColors?: unknown[] } | null) ?? {};
    const hasColorVariants =
      Array.isArray(pVariants.cupColors) && pVariants.cupColors.length > 0;
    if (!hasColorVariants) {
      const parsedStock = parseInt(
        ((p.specs as Record<string, string> | null) ?? {})["Ilość"] ?? "",
        10,
      );
      if (Number.isFinite(parsedStock) && parsedStock <= 0) return false;
    }
    if (searchWords.length) {
      const haystack = normalizeSearch(
        `${(p.title as string) ?? ""} ${((p.tags as string[] | null) ?? []).join(" ")}`,
      );
      if (!searchWords.every((w) => haystack.includes(w))) return false;
    }
    return true;
  });

  const effectivePrice = (p: (typeof allProducts)[number]) =>
    (p.sale_price_grosze as number | null) ?? (p.price_grosze as number) ?? 0;
  const isOnSale = (p: (typeof allProducts)[number]) =>
    salePercent(p.price_grosze as number, p.sale_price_grosze as number | null) != null;

  const filtered = baseProducts.filter((p) => {
    if (promoOnly && !isOnSale(p)) return false;
    // Filtr cenowy działa na cenie efektywnej (po obniżce, jeśli jest).
    const price =
      (p.sale_price_grosze as number | null) ?? (p.price_grosze as number) ?? 0;
    if (price < selectedMinGr || price > selectedMaxGr) return false;
    if (selectedCategory) {
      // Produkt może należeć do wielu kategorii — sprawdzamy całą tablicę,
      // nie tylko główną (category). Fallback na pojedyncze pole.
      const cats =
        (p.categories as string[] | null) ?? [(p.category as string | null) ?? ""];
      if (!cats.some((c) => childSlugs.has(c))) return false;
    }
    return true;
  });

  // Sortowanie stabilne; „polecane” = kolejność z bazy (przypięte, potem nowości).
  const createdAt = (p: (typeof allProducts)[number]) =>
    Date.parse((p.created_at as string | null) ?? "") || 0;
  const products =
    sortKey === "polecane"
      ? filtered
      : [...filtered].sort((a, b) => {
          switch (sortKey) {
            case "price_asc":
              return effectivePrice(a) - effectivePrice(b) || createdAt(b) - createdAt(a);
            case "price_desc":
              return effectivePrice(b) - effectivePrice(a) || createdAt(b) - createdAt(a);
            case "popular":
              return (
                ((b.sold_count as number | null) ?? 0) - ((a.sold_count as number | null) ?? 0) ||
                createdAt(b) - createdAt(a)
              );
            default: // newest
              return createdAt(b) - createdAt(a);
          }
        });

  // Lekka lista do licznika w panelu filtrów (cena efektywna, kategorie, promocja).
  const filterIndex: FilterIndexItem[] = baseProducts.map((p) => ({
    p: effectivePrice(p),
    c: (p.categories as string[] | null) ?? [(p.category as string | null) ?? ""],
    s: isOnSale(p),
  }));

  type CatWithDesc = Category & {
    description?: string | null;
    long_description?: string | null;
    image_url?: string | null;
    seo_h1?: string | null;
    meta_description?: string | null;
    faq?: string | null;
  };
  const selectedCat = selectedCategory
    ? (categories as CatWithDesc[]).find((c) => c.slug === selectedCategory) ?? null
    : null;
  const headerLabel =
    selectedCat?.seo_h1?.trim() || selectedCat?.name || (selectedCategory ? selectedCategory : "Sklep");
  const shortDesc = selectedCat?.description ?? null;
  const longDesc = selectedCat?.long_description ?? null;
  const faq = parseFaq(selectedCat?.faq);
  // Długi opis: wstęp (do pierwszego nagłówka ##) widoczny, reszta rozwijana.
  const descCut = longDesc ? longDesc.search(/\n\s*\n##\s/) : -1;
  const longDescIntro = longDesc ? (descCut > 0 ? longDesc.slice(0, descCut) : longDesc) : "";
  const longDescRest = longDesc && descCut > 0 ? longDesc.slice(descCut).trim() : "";
  const longDescSections = longDescRest
    ? longDescRest
        .split(/\n\s*\n(?=##\s)/)
        .map((chunk) => {
          const [first, ...rest] = chunk.trim().split("\n");
          return {
            title: first.replace(/^#{2,3}\s+/, "").replace(/\*\*/g, "").trim(),
            body: rest.join("\n").trim(),
          };
        })
        .filter((sec) => sec.title && sec.body)
    : [];

  // Dane strukturalne (Google, wyszukiwarki AI): strona kategorii, okruszki,
  // lista produktów i FAQ. Bez kategorii 18+.
  const catUrl = selectedCat ? `${SITE_URL}/sklep/kategoria/${selectedCat.slug}` : null;
  const jsonLd =
    selectedCat && catUrl && !adultCatSlugs.has(selectedCat.slug)
      ? [
          {
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            "@id": catUrl,
            url: catUrl,
            name: headerLabel,
            description:
              selectedCat.meta_description || shortDesc || (longDesc ? stripMarkdown(longDesc).slice(0, 300) : undefined),
            inLanguage: "pl-PL",
            isPartOf: { "@type": "WebSite", name: "Wredny Kubek", url: SITE_URL },
            mainEntity: {
              "@type": "ItemList",
              numberOfItems: products.length,
              itemListElement: products.slice(0, 30).map((p, i) => ({
                "@type": "ListItem",
                position: i + 1,
                url: `${SITE_URL}/sklep/${p.slug}`,
                name: p.title,
              })),
            },
          },
          {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Strona główna", item: `${SITE_URL}/` },
              { "@type": "ListItem", position: 2, name: "Sklep", item: `${SITE_URL}/sklep` },
              { "@type": "ListItem", position: 3, name: headerLabel, item: catUrl },
            ],
          },
          ...(faq.length
            ? [
                {
                  "@context": "https://schema.org",
                  "@type": "FAQPage",
                  mainEntity: faq.map((f) => ({
                    "@type": "Question",
                    name: f.q,
                    acceptedAnswer: { "@type": "Answer", text: stripMarkdown(f.a) },
                  })),
                },
              ]
            : []),
        ]
      : null;

  // Bramka 18+: gdy wybrana kategoria (lub jej rodzic) jest oznaczona jako dla
  // dorosłych — flagą is_adult LUB po nazwie/slug (18, wulgarne, dorosłych).
  type CatAdult = Category & { is_adult?: boolean; parent_id?: string | null };
  const looksAdult = (c?: CatAdult | null) =>
    !!c && (c.is_adult === true || /18\+?|wulgar|doros/i.test(`${c.slug ?? ""} ${c.name ?? ""}`));
  let requireAgeGate = false;
  if (selectedCat) {
    const sc = selectedCat as CatAdult;
    requireAgeGate = looksAdult(sc);
    if (!requireAgeGate && sc.parent_id) {
      const parent = (categories as CatAdult[]).find((c) => c.id === sc.parent_id);
      requireAgeGate = looksAdult(parent);
    }
  }

  // Kontenery kolekcji (tylko /sklep bez kategorii i wyszukiwania; widoczne
  // wyłącznie na telefonie/tablecie — patrz lg:hidden w ShopCollection).
  const everyN =
    (collectionSettingsRes.data as { every_n?: number } | null)?.every_n ?? DEFAULT_EVERY_N;
  const collections: ShopCollectionData[] =
    showCollections && !searchWords.length
      ? ((collectionsRes.data ?? []) as ShopCollectionRow[]).map((c) => ({
          id: c.id,
          title: c.title,
          subtitle: c.subtitle ?? undefined,
          href: `/sklep/kategoria/${c.category_slug}`,
          video: c.media_type === "video" ? c.video_url ?? undefined : undefined,
          image:
            c.media_type === "video" || c.media_type === "image"
              ? c.image_url ?? undefined
              : undefined,
          tiktokId: c.media_type === "tiktok" ? tiktokVideoId(c.tiktok_url) ?? undefined : undefined,
          products: withFeaturedFirst(
            allProducts.filter((p) => {
              const cats = (p.categories as string[] | null) ?? [(p.category as string | null) ?? ""];
              return cats.includes(c.category_slug) && !cats.some((x) => adultCatSlugs.has(x));
            }),
            c.featured_slug,
          )
            .slice(0, c.max_products ?? 12)
            .map((p) => {
              const img = (p.images as string[] | null)?.[0] ?? null;
              return {
                slug: p.slug as string,
                title: p.title as string,
                image: img,
                thumb: thumbUrl(img),
                priceGrosze: p.price_grosze as number,
                salePriceGrosze: (p.sale_price_grosze as number | null) ?? null,
              };
            }),
        })).filter((c) => c.products.length > 0)
      : [];

  return (
    <>
      {requireAgeGate && selectedCategory && <AgeGate categorySlug={selectedCategory} />}
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
        />
      )}
      <header className="bg-muted">
        <div className="container mx-auto px-5 py-10 sm:px-6 lg:px-10 xl:px-12">
          <h1 className="text-3xl font-bold tracking-tight">{headerLabel}</h1>
          <p className="mt-2 text-muted-foreground">
            {shortDesc ||
              (selectedCategory
                ? `Produkty w kategorii: ${headerLabel}`
                : "Kubki z charakterem — gotowe nadruki i personalizacja.")}
          </p>
        </div>
      </header>

      <ShopSearch
        filters={{
          categories,
          globalMinGr,
          globalMaxGr,
          selectedCategory,
          selectedMinGr,
          selectedMaxGr,
          sort: sortKey,
          promo: promoOnly,
          index: filterIndex,
        }}
      />

      {/* Link do opinii — pod wyszukiwarką */}
      <div className="container mx-auto px-5 pt-6 sm:px-6 lg:px-10 xl:px-12">
        <ReviewsLink className="sm:inline-flex sm:w-auto" />
      </div>

      <section className="container mx-auto px-5 pb-10 pt-6 sm:px-6 lg:px-10 xl:px-12">
        <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
          <ShopFilters
            categories={categories}
            globalMinGr={globalMinGr}
            globalMaxGr={globalMaxGr}
            selectedCategory={selectedCategory}
            selectedMinGr={selectedMinGr}
            selectedMaxGr={selectedMaxGr}
          />

          <div>
            {!products.length ? (
              <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center">
                <p className="text-muted-foreground">
                  Brak produktów spełniających wybrane kryteria.
                </p>
              </div>
            ) : (
              <>
                <p className="mb-4 text-sm text-muted-foreground">
                  Znaleziono {products.length} produkt
                  {products.length === 1 ? "" : products.length < 5 ? "y" : "ów"}
                </p>
                <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:gap-5 lg:grid-cols-2 xl:grid-cols-3">
                  {products.map((p, idx) => {
                    const collection =
                      (idx + 1) % everyN === 0
                        ? collections[(idx + 1) / everyN - 1]
                        : undefined;
                    const cover = (p.images as string[])?.[0];
                    const pct = salePercent(
                      p.price_grosze as number,
                      p.sale_price_grosze as number | null,
                    );
                    const pCats =
                      (p.categories as string[] | null) ?? [(p.category as string | null) ?? ""];
                    const isAdult = pCats.some((c) => adultCatSlugs.has(c));
                    const card = (
                      <Link
                        key={p.slug as string}
                        href={`/sklep/${p.slug}`}
                        className="group min-w-0 overflow-hidden rounded-xl border border-border bg-card transition hover:border-primary hover:shadow-md sm:rounded-2xl"
                      >
                        <div className="relative aspect-square bg-muted group/card">
                          {cover ? (
                            <Image
                              src={thumbUrl(cover)}
                              alt={p.title as string}
                              fill
                              className="object-cover transition group-hover:scale-105"
                              sizes="(min-width: 1280px) 25vw, 50vw"
                              unoptimized
                            />
                          ) : (
                            <div className="grid h-full place-items-center text-xs text-muted-foreground">
                              brak zdjęcia
                            </div>
                          )}
                          <div className="absolute right-2 top-2">
                            <WishlistButton slug={p.slug as string} initialSaved={savedSlugs.has(p.slug as string)} />
                          </div>
                          {pct != null && (
                            <SaleBadge
                              percent={pct}
                              className="absolute left-1.5 top-1.5 origin-top-left scale-75 sm:left-2 sm:top-2 sm:scale-100"
                            />
                          )}
                        </div>
                        <div className="p-2.5 sm:p-4">
                          <p className="line-clamp-2 text-sm font-semibold leading-snug sm:text-base">
                            {p.title}
                          </p>
                          <div className="mt-1.5 flex items-start justify-between sm:mt-2">
                            {pct != null ? (
                              <span className="flex flex-col">
                                <span className="text-xs text-muted-foreground line-through">
                                  {formatPrice(p.price_grosze as number)}
                                </span>
                                <span className="text-base font-bold text-rose-600 sm:text-lg">
                                  {formatPrice(p.sale_price_grosze as number)}
                                </span>
                              </span>
                            ) : (
                              <span className="text-base font-bold text-primary sm:text-lg">
                                {priceLabel(p.price_grosze as number, p.variants)}
                              </span>
                            )}
                          </div>
                        </div>
                      </Link>
                    );
                    const tile = isAdult ? (
                      <AdultProductCard key={p.slug as string} cover={cover}>
                        {card}
                      </AdultProductCard>
                    ) : (
                      card
                    );
                    return collection ? (
                      <React.Fragment key={p.slug as string}>
                        {tile}
                        <ShopCollection data={collection} />
                      </React.Fragment>
                    ) : (
                      tile
                    );
                  })}
                </div>
              </>
            )}

            {longDesc && (
              <div className="mt-12 border-t border-border pt-8">
                {/* Wstęp widoczny; każda sekcja „## …” rozwijana jak FAQ. Tekst zostaje w HTML (SEO). */}
                <div className="max-w-3xl text-sm text-muted-foreground">
                  <CategoryRichText text={longDescIntro} />
                  {longDescSections.length > 0 && (
                    <div className="mt-6 divide-y divide-border rounded-2xl border border-border bg-card">
                      {longDescSections.map((sec, i) => (
                        <details key={i} className="group p-4">
                          <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                            <div className="flex items-start justify-between gap-3">
                              <h2 className="text-base font-semibold text-foreground">{sec.title}</h2>
                              <span className="text-muted-foreground transition group-open:rotate-45">+</span>
                            </div>
                          </summary>
                          <div className="mt-3">
                            <CategoryRichText text={sec.body} />
                          </div>
                        </details>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {faq.length > 0 && (
              <section className="mt-10 max-w-3xl border-t border-border pt-8">
                <h2 className="mb-4 text-lg font-bold">Najczęściej zadawane pytania</h2>
                <div className="divide-y divide-border rounded-2xl border border-border bg-card">
                  {faq.map((f, i) => (
                    <details key={i} className="group p-4">
                      <summary className="cursor-pointer list-none font-medium marker:hidden">
                        <span className="flex items-start justify-between gap-3">
                          {f.q}
                          <span className="text-muted-foreground transition group-open:rotate-45">+</span>
                        </span>
                      </summary>
                      <div className="mt-2 text-sm text-muted-foreground">
                        <CategoryRichText text={f.a} />
                      </div>
                    </details>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
