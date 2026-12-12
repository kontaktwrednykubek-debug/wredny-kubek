/** Kontener kolekcji w sklepie (tabela shop_collections), zarządzany z panelu. */
export type ShopCollectionRow = {
  id: string;
  title: string;
  subtitle: string | null;
  category_slug: string;
  media_type: "none" | "video" | "image" | "tiktok";
  video_url: string | null;
  image_url: string | null;
  tiktok_url: string | null;
  /** Wybrany główny produkt (slug) — pierwszy w pasku i na dużym kwadracie. */
  featured_slug: string | null;
  max_products: number;
  active: boolean;
  sort_order: number;
  created_at: string;
};

export const MEDIA_TYPES = ["none", "video", "image", "tiktok"] as const;
export const DEFAULT_EVERY_N = 6;

const txt = (v: unknown, max: number) => {
  const s = String(v ?? "").trim().slice(0, max);
  return s || null;
};

/** Numer filmu z linku TikToka (…/video/7281234567890123456). */
export function tiktokVideoId(url: string | null | undefined): string | null {
  const m = String(url ?? "").match(/\/video\/(\d{8,25})/);
  return m ? m[1] : null;
}

/** Odtwarzacz TikToka bez interfejsu: sam, wyciszony, w pętli. */
export function tiktokPlayerUrl(id: string): string {
  const q = new URLSearchParams({
    autoplay: "1",
    loop: "1",
    muted: "1",
    controls: "0",
    progress_bar: "0",
    play_button: "0",
    volume_control: "0",
    fullscreen_button: "0",
    timestamp: "0",
    music_info: "0",
    description: "0",
    rel: "0",
    native_context_menu: "0",
    closed_caption: "0",
  });
  return `https://www.tiktok.com/player/v1/${id}?${q.toString()}`;
}

/** Bezpieczny rekord shop_collections z danych formularza. */
export function shopCollectionRow(b: Record<string, unknown>) {
  const mt = MEDIA_TYPES.includes(b.media_type as never)
    ? (b.media_type as ShopCollectionRow["media_type"])
    : "none";
  const max = Math.round(Number(b.max_products));
  const sort = Math.round(Number(b.sort_order));
  return {
    title: String(b.title ?? "").trim().slice(0, 80),
    subtitle: txt(b.subtitle, 160),
    category_slug: String(b.category_slug ?? "").trim().slice(0, 120),
    media_type: mt,
    video_url: txt(b.video_url, 1000),
    image_url: txt(b.image_url, 1000),
    tiktok_url: txt(b.tiktok_url, 500),
    // Wysyłane tylko, gdy wybrano produkt — dzięki temu zapis działa też
    // przed migracją 0031 (bez kolumny featured_slug).
    ...(txt(b.featured_slug, 200) ? { featured_slug: txt(b.featured_slug, 200) } : {}),
    max_products: Number.isFinite(max) ? Math.min(30, Math.max(3, max)) : 12,
    active: b.active === undefined ? true : Boolean(b.active),
    sort_order: Number.isFinite(sort) ? sort : 0,
  };
}

/** Komunikat o błędzie walidacji albo null, gdy rekord jest poprawny. */
export function validateShopCollection(row: ReturnType<typeof shopCollectionRow>): string | null {
  if (!row.title) return "Podaj tytuł kontenera.";
  if (!row.category_slug) return "Wybierz kategorię.";
  if (row.media_type === "video" && !row.video_url) return "Wgraj film albo zmień rodzaj obrazu.";
  if (row.media_type === "image" && !row.image_url) return "Wgraj zdjęcie albo zmień rodzaj obrazu.";
  if (row.media_type === "tiktok" && !tiktokVideoId(row.tiktok_url))
    return "Wklej poprawny link do filmu na TikToku (…/video/123…).";
  return null;
}

export const MISSING_TABLE_HINT =
  "Brak tabeli shop_collections w bazie — wklej migrację 0030_shop_collections.sql w SQL Editorze Supabase.";
export const tableHint = (m: string) =>
  /featured_slug/.test(m)
    ? "Brak kolumny featured_slug — wklej migrację 0031_shop_collection_featured.sql w SQL Editorze Supabase."
    : /shop_collection/.test(m) && /exist|schema|find/i.test(m)
      ? MISSING_TABLE_HINT
      : m;

/** Produkty kontenera: wybrany główny produkt na początku, potem reszta. */
export function withFeaturedFirst<T extends { slug: unknown }>(
  products: T[],
  featured: string | null | undefined,
): T[] {
  if (!featured) return products;
  const f = products.find((p) => p.slug === featured);
  return f ? [f, ...products.filter((p) => p !== f)] : products;
}
