/** Opcje sortowania sklepu (parametr ?sort=). Wspólne dla serwera i panelu. */
export const SHOP_SORTS = [
  { key: "polecane", label: "Polecane" },
  { key: "newest", label: "Najnowsze" },
  { key: "price_asc", label: "Cena: od najniższej" },
  { key: "price_desc", label: "Cena: od najwyższej" },
  { key: "popular", label: "Najczęściej kupowane" },
] as const;

export type ShopSortKey = (typeof SHOP_SORTS)[number]["key"];

export function parseShopSort(v: string | null | undefined): ShopSortKey {
  return SHOP_SORTS.some((s) => s.key === v) ? (v as ShopSortKey) : "polecane";
}

/** Lekki opis produktu do liczenia wyników w panelu: cena efektywna, kategorie, promocja. */
export type FilterIndexItem = { p: number; c: string[]; s: boolean };
