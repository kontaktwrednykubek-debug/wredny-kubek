/**
 * Miniatury zdjęć produktów.
 *
 * Każde zdjęcie wgrane przez /api/shop-products/upload ma obok siebie miniaturę
 * `<nazwa>.thumb.webp` (szer. THUMB_WIDTH px). Na listach/siatkach używamy
 * miniatur — pełne zdjęcie (do 1600 px) tylko w galerii produktu. To mocno
 * ogranicza transfer z Supabase Storage.
 */

export const THUMB_WIDTH = 500;
export const THUMB_QUALITY = 75;
/** Pliki w Storage mają unikalne nazwy, więc mogą być cache'owane „na zawsze”. */
export const STORAGE_CACHE_SECONDS = "31536000";

const PRODUCT_IMG =
  /\/storage\/v1\/object\/public\/shop-products\/[0-9a-f-]{36}\/[^/?]+\.(webp|jpe?g|png|gif|avif)(\?.*)?$/i;

/** Ścieżka miniatury w buckecie dla danej ścieżki oryginału. */
export function thumbPath(path: string): string {
  return path.replace(/\.[a-z0-9]+$/i, ".thumb.webp");
}

/** URL miniatury dla zdjęcia produktu z Storage; inne adresy bez zmian. */
export function thumbUrl<T extends string | null | undefined>(url: T): T {
  if (!url || url.includes(".thumb.webp") || !PRODUCT_IMG.test(url)) return url;
  return url.replace(/\.[a-z0-9]+(\?.*)?$/i, ".thumb.webp") as T;
}
