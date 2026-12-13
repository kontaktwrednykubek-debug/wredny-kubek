/** Kolumny globalnych wariantów (bez opisu i rodzaju — patrz migracje 0026, 0032). */
export const CUP_VARIANT_BASE_COLS =
  "id, name, image_url, sort_order, stock_count, price_grosze, materials, extra_info";
export const CUP_VARIANT_COLS = `${CUP_VARIANT_BASE_COLS}, description, kind`;

/**
 * Rodzaje wariantów. `color` to kolor kubka (cena zastępuje bazową),
 * pozostałe to dodatki z własnym stanem i dopłatą do ceny.
 */
export type VariantKind = "color" | "box" | "drink" | "mug" | "chocolate";
export type AddonKind = Exclude<VariantKind, "color">;

/** Kolejność wyboru dodatków na stronie produktu: box → kawa/herbata → kubek → czekolada. */
export const ADDON_KINDS: AddonKind[] = ["box", "drink", "mug", "chocolate"];

export const VARIANT_KIND_LABELS: Record<VariantKind, { plural: string; single: string; pick: string }> = {
  color: { plural: "Kolory kubków", single: "Kolor kubka", pick: "Kolor" },
  box: { plural: "Pudełka prezentowe", single: "Pudełko prezentowe", pick: "Pudełko prezentowe" },
  drink: { plural: "Kawa i herbata", single: "Kawa / herbata", pick: "Kawa czy herbata" },
  mug: { plural: "Kubki ozdobne", single: "Kubek ozdobny", pick: "Kubek ozdobny" },
  chocolate: { plural: "Czekolada", single: "Czekolada", pick: "Czekolada" },
};

export function isVariantKind(v: unknown): v is VariantKind {
  return v === "color" || v === "box" || v === "drink" || v === "mug" || v === "chocolate";
}

/** Rodzaj wiersza; brak kolumny (stara baza) = kolor. */
export function kindOf(row: { kind?: string | null }): VariantKind {
  return isVariantKind(row.kind) ? row.kind : "color";
}

/** Wybrane dodatki produktu: shop_products.variants.addons. */
export type ProductAddons = Partial<Record<AddonKind, string[]>>;

export function productAddonIds(addons: ProductAddons | null | undefined): string[] {
  if (!addons) return [];
  return ADDON_KINDS.flatMap((k) => addons[k] ?? []);
}

type QueryResult<T> = { data: T | null; error: { code?: string; message: string } | null };

/**
 * Pobiera warianty z kolumnami `description` i `kind`; jeśli migracje 0026/0032
 * nie są jeszcze wgrane (Postgres 42703 = brak kolumny), ponawia bez nich,
 * żeby sklep działał dalej.
 */
export async function selectWithDescription<T>(
  run: (cols: string) => PromiseLike<QueryResult<T>>,
): Promise<QueryResult<T>> {
  const res = await run(CUP_VARIANT_COLS);
  if (res.error && (res.error.code === "42703" || /description|kind/.test(res.error.message))) {
    const withDesc = await run(`${CUP_VARIANT_BASE_COLS}, description`);
    if (!withDesc.error) return withDesc;
    return run(CUP_VARIANT_BASE_COLS);
  }
  return res;
}
