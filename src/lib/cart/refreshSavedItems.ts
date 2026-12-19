import type { SupabaseClient } from "@supabase/supabase-js";
import type { SavedCartItem } from "./savedCarts";

/**
 * Odświeża zapisany koszyk przed przypomnieniem / przywróceniem (po
 * tygodniach ceny i stany się zmieniają):
 *  - usuwa produkty sklepu niepublikowane, usunięte albo wyprzedane
 *    (stan bazowy „Ilość” = 0 przy produktach bez wariantu koloru),
 *  - produktom bez koloru i dodatków ustawia aktualną cenę (z obniżką).
 * Pozycje spoza sklepu (projekty, boksy) zostają bez zmian.
 */
export async function refreshSavedItems(
  db: SupabaseClient,
  items: SavedCartItem[],
): Promise<SavedCartItem[]> {
  const slugs = [
    ...new Set(items.filter((i) => i.productId.startsWith("shop:")).map((i) => i.productId.slice(5))),
  ];
  if (!slugs.length) return items;

  const { data } = await db
    .from("shop_products")
    .select("slug, is_published, price_grosze, sale_price_grosze, specs, variants")
    .in("slug", slugs);
  const bySlug = new Map((data ?? []).map((p) => [p.slug as string, p]));

  const out: SavedCartItem[] = [];
  for (const it of items) {
    if (!it.productId.startsWith("shop:")) {
      out.push(it);
      continue;
    }
    const p = bySlug.get(it.productId.slice(5));
    if (!p || p.is_published !== true) continue;
    const cupColors = ((p.variants as { cupColors?: unknown[] } | null)?.cupColors ?? []) as unknown[];
    if (!cupColors.length) {
      const stock = parseInt(((p.specs as Record<string, string> | null) ?? {})["Ilość"] ?? "", 10);
      if (Number.isFinite(stock) && stock <= 0) continue;
    }
    const simple = !it.variant?.color && !(it.variant?.addons?.length);
    const current = ((p.sale_price_grosze as number | null) ?? (p.price_grosze as number)) || 0;
    out.push(simple && current > 0 ? { ...it, unitPriceGr: current } : it);
  }
  return out;
}
