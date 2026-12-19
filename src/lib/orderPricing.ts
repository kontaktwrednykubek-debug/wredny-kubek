import type { SupabaseClient } from "@supabase/supabase-js";
import { productsConfig, type ProductId } from "@/config/products";
import { calculatePrice } from "@/lib/pricing";
import { salePercent } from "@/components/SaleBadge";

/**
 * Ceny pozycji zamówienia liczone WYŁĄCZNIE po stronie serwera.
 * Cena z przeglądarki (unitPriceGr) jest ignorowana — liczymy ją tak samo jak
 * strona produktu i koszyk:
 *  - produkt sklepu: cena koloru (nadpisanie w produkcie > cena globalna koloru
 *    > cena bazowa), obniżka procentowa z ceny bazowej, + dopłaty za dodatki,
 *  - kubek w ciemno: cena z konfiguracji (gdy włączony),
 *  - projekt z edytora: cena z konfiguracji produktu i elementów projektu,
 *  - gratis z promocji „kup X, Y gratis”: 0 zł, ale tylko tyle sztuk, ile
 *    daje aktywna promocja, i tylko najtańszy kwalifikujący się produkt.
 */

export const MYSTERY_MUG_ID = "mystery-mug";

export type PricedInput = {
  productId: string;
  designId: string | null;
  variantColor?: string;
  addonIds?: string[];
  quantity: number;
  isGratis?: boolean;
};

export type PriceResult =
  | { ok: true; prices: number[]; boxSlugs: Set<string> }
  | { ok: false; error: string };

type CupColorCfg = { id: string; priceGrosze?: number | null };
type ProductVariantsCfg = { cupColors?: CupColorCfg[]; addons?: Record<string, string[] | undefined> };

export async function priceOrderItems(db: SupabaseClient, items: PricedInput[]): Promise<PriceResult> {
  const shopSlugs = [
    ...new Set(items.filter((i) => i.productId.startsWith("shop:")).map((i) => i.productId.slice(5))),
  ];
  const variantIds = [
    ...new Set(items.flatMap((i) => [i.variantColor, ...(i.addonIds ?? [])]).filter((x): x is string => !!x)),
  ];
  const designIds = [...new Set(items.map((i) => i.designId).filter((x): x is string => !!x))];
  const needMystery = items.some((i) => i.productId === MYSTERY_MUG_ID);
  const needPromo = items.some((i) => i.isGratis);

  const [productsRes, variantsRes, designsRes, mysteryRes, promoRes] = await Promise.all([
    shopSlugs.length
      ? db
          .from("shop_products")
          .select("slug, title, is_published, price_grosze, sale_price_grosze, variants, is_box")
          .in("slug", shopSlugs)
      : Promise.resolve({ data: [] as Record<string, unknown>[] }),
    variantIds.length
      ? db.from("cup_color_variants").select("id, price_grosze").in("id", variantIds)
      : Promise.resolve({ data: [] as Record<string, unknown>[] }),
    designIds.length
      ? db.from("designs").select("id, data").in("id", designIds)
      : Promise.resolve({ data: [] as Record<string, unknown>[] }),
    needMystery
      ? db
          .from("mystery_mug_config")
          .select("enabled, price_grosze")
          .order("created_at", { ascending: true })
          .limit(1)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    needPromo
      ? db
          .from("promotions")
          .select("active, buy_qty, get_qty")
          .order("created_at", { ascending: true })
          .limit(1)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const products = new Map(
    ((productsRes.data ?? []) as Record<string, unknown>[]).map((p) => [p.slug as string, p]),
  );
  const variantPrice = new Map(
    ((variantsRes.data ?? []) as Record<string, unknown>[]).map((v) => [
      v.id as string,
      (v.price_grosze as number | null) ?? null,
    ]),
  );
  const designs = new Map(
    ((designsRes.data ?? []) as Record<string, unknown>[]).map((d) => [d.id as string, d.data]),
  );
  const boxSlugs = new Set<string>();

  const prices: number[] = [];
  for (const it of items) {
    if (it.isGratis) {
      prices.push(0); // sprawdzane zbiorczo niżej
      continue;
    }

    // ---- Produkt sklepu ----
    if (it.productId.startsWith("shop:")) {
      const p = products.get(it.productId.slice(5));
      if (!p || p.is_published !== true) {
        return { ok: false, error: "Jeden z produktów w koszyku nie jest już dostępny. Usuń go i spróbuj ponownie." };
      }
      if (p.is_box) boxSlugs.add(p.slug as string);
      const base = (p.price_grosze as number) ?? 0;
      const sale = (p.sale_price_grosze as number | null) ?? null;
      const cfg = ((p.variants as ProductVariantsCfg | null) ?? {}) as ProductVariantsCfg;

      let regular = base;
      if (it.variantColor) {
        const c = (cfg.cupColors ?? []).find((x) => x.id === it.variantColor);
        if (!c) return { ok: false, error: `Wybrany wariant produktu „${p.title}” nie jest już dostępny.` };
        regular = c.priceGrosze ?? variantPrice.get(c.id) ?? base;
      }
      const unit = salePercent(base, sale) != null ? Math.round((regular * sale!) / base) : regular;

      let addonsGr = 0;
      const allowedAddons = new Set(Object.values(cfg.addons ?? {}).flatMap((ids) => ids ?? []));
      for (const id of it.addonIds ?? []) {
        if (!allowedAddons.has(id)) {
          return { ok: false, error: `Wybrany dodatek do „${p.title}” nie jest już dostępny.` };
        }
        addonsGr += variantPrice.get(id) ?? 0;
      }
      prices.push(unit + addonsGr);
      continue;
    }

    // ---- Kubek w ciemno ----
    if (it.productId === MYSTERY_MUG_ID) {
      const m = mysteryRes.data as { enabled?: boolean; price_grosze?: number } | null;
      if (!m?.enabled || !m.price_grosze) {
        return { ok: false, error: "„Kubek w ciemno” jest chwilowo niedostępny. Usuń go z koszyka." };
      }
      prices.push(m.price_grosze);
      continue;
    }

    // ---- Projekt z edytora ----
    if (it.productId in productsConfig) {
      const data = it.designId ? (designs.get(it.designId) as { elements?: { kind?: string }[] } | undefined) : undefined;
      const elements = Array.isArray(data?.elements) ? data!.elements! : [];
      prices.push(
        calculatePrice(it.productId as ProductId, {
          textElements: elements.filter((e) => e?.kind === "text").length,
          imageElements: elements.filter((e) => e?.kind === "image").length,
        }),
      );
      continue;
    }

    return { ok: false, error: "Nieznany produkt w koszyku. Wyczyść koszyk i dodaj produkty ponownie." };
  }

  // ---- Gratisy z promocji ----
  const gratisQty = items.reduce((s, it) => s + (it.isGratis ? it.quantity : 0), 0);
  if (gratisQty > 0) {
    const promo = promoRes.data as { active?: boolean; buy_qty?: number; get_qty?: number } | null;
    const eligible = items
      .map((it, i) => ({ it, price: prices[i] }))
      .filter(
        ({ it }) =>
          !it.isGratis &&
          it.productId !== MYSTERY_MUG_ID &&
          !(it.productId.startsWith("shop:") && boxSlugs.has(it.productId.slice(5))),
      );
    const paidQty = eligible.reduce((s, e) => s + e.it.quantity, 0);
    const allowed =
      promo?.active && promo.buy_qty && promo.buy_qty > 0
        ? Math.floor(paidQty / promo.buy_qty) * (promo.get_qty ?? 0)
        : 0;
    if (gratisQty > allowed) {
      return { ok: false, error: "Promocja w koszyku się zmieniła. Odśwież koszyk i spróbuj ponownie." };
    }
    const cheapest = eligible.length ? Math.min(...eligible.map((e) => e.price)) : 0;
    for (const it of items.filter((x) => x.isGratis)) {
      // Gratisem może być tylko produkt z koszyka, nie droższy od najtańszego płatnego.
      const match = eligible.find(
        (e) =>
          e.it.productId === it.productId &&
          (e.it.designId ?? null) === (it.designId ?? null) &&
          (e.it.variantColor ?? null) === (it.variantColor ?? null),
      );
      if (!match || match.price > cheapest) {
        return { ok: false, error: "Promocja w koszyku się zmieniła. Odśwież koszyk i spróbuj ponownie." };
      }
    }
  }

  return { ok: true, prices, boxSlugs };
}
