import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ADDON_KINDS, selectWithDescription, type AddonKind, type ProductAddons } from "@/lib/cupVariants";

export async function GET(
  _req: Request,
  { params }: { params: { slug: string } },
) {
  const supabase = createSupabaseServerClient();
  
  // Get product ID and selected variants (cupColors) from slug
  const { data: product, error: productFetchError } = await supabase
    .from("shop_products")
    .select("id, variants")
    .eq("slug", params.slug)
    .eq("is_published", true)
    .maybeSingle();
    
  if (productFetchError || !product) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }
  
  // Extract selected cup color IDs from product.variants JSONB
  const selectedCupColors = (product.variants as any)?.cupColors as
    | Array<{ id: string; priceGrosze?: number | null }>
    | undefined;
  const colorIds = selectedCupColors?.map((c) => c.id) ?? [];
  // Dodatki (pudełko / kawa-herbata / kubek ozdobny) — grupa wg konfiguracji produktu.
  const addonCfg = ((product.variants as any)?.addons ?? {}) as ProductAddons;
  const addonKindById = new Map<string, AddonKind>();
  for (const k of ADDON_KINDS) for (const id of addonCfg[k] ?? []) addonKindById.set(id, k);
  const selectedIds = [...new Set([...colorIds, ...addonKindById.keys()])];
  // Mapa cen custom per wariant (null = cena bazowa produktu)
  const priceMap = new Map<string, number | null>();
  selectedCupColors?.forEach((c) => priceMap.set(c.id, c.priceGrosze ?? null));
  
  // If admin didn't select any colors, return empty list
  if (selectedIds.length === 0) {
    return NextResponse.json({ variants: [], addons: {} });
  }
  
  // Get only the selected cup variants with global stock + global price
  const { data: globalVariants, error: globalError } = await selectWithDescription<any[]>((cols) =>
    supabase
      .from("cup_color_variants")
      .select(cols)
      .in("id", selectedIds)
      .order("sort_order", { ascending: true }),
  );
    
  if (globalError) {
    console.error("[product-variants] Error:", { globalError });
    return NextResponse.json({ error: "Database error" }, { status: 500 });
  }

  // Stan magazynowy = JEDEN wspólny stan globalny per kolor (cup_color_variants).
  // Produkty dzielące ten sam kolor korzystają z tej samej puli.
  const mapped = globalVariants?.map((item: any) => {
    const globalStock = item.stock_count ?? 0;

    return {
      id: item.id,
      name: item.name,
      imageUrl: item.image_url,
      sortOrder: item.sort_order,
      stockCount: globalStock,
      // Cena: nadpisanie per produkt > globalna cena koloru > null (=cena bazowa)
      priceGrosze: priceMap.get(item.id) ?? item.price_grosze ?? null,
      // Specyfikacja globalna koloru — zmienia się wraz z wybranym wariantem.
      materials: (item.materials as string[] | null) ?? [],
      extraInfo: (item.extra_info as string[] | null) ?? [],
      // Krótki opis koloru — pod kafelkami wariantów na stronie produktu.
      description: (item.description as string | null)?.trim() || null,
      globalStock, // For admin reference
    };
  }) ?? [];

  const colorSet = new Set(colorIds);
  const variants = mapped.filter((v) => colorSet.has(v.id));
  // Dodatki: cena = dopłata z globalnego wariantu (null = w cenie).
  const addons: Partial<Record<AddonKind, typeof mapped>> = {};
  for (const v of mapped) {
    const k = addonKindById.get(v.id);
    if (!k) continue;
    (addons[k] ??= []).push(v);
  }

  return NextResponse.json({ variants, addons });
}
