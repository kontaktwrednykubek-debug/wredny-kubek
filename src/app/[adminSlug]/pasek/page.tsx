import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PasekAdmin, type CodeOption, type ProductOption } from "./PasekAdmin";

export const metadata = { title: "Pasek / Promocje" };
export const dynamic = "force-dynamic";

export default async function PasekPage() {
  const supabase = createSupabaseServerClient();
  const { data } = await supabase
    .from("shop_products")
    .select("slug, title, images, price_grosze")
    .order("title", { ascending: true });

  const products: ProductOption[] = (data ?? []).map((p) => ({
    slug: p.slug as string,
    title: (p.title as string) ?? p.slug,
    image: ((p.images as string[] | null) ?? [])[0] ?? null,
    price_grosze: (p.price_grosze as number) ?? 0,
  }));

  const { data: codeRows } = await supabase
    .from("discount_codes")
    .select("code, type, value, active, valid_until")
    .is("scratch_batch_id", null)
    .order("created_at", { ascending: false });
  const codes: CodeOption[] = (codeRows ?? []).map((c) => ({
    code: c.code as string,
    type: c.type as string,
    value: (c.value as number | null) ?? null,
    active:
      Boolean(c.active) &&
      (!c.valid_until || new Date(c.valid_until as string).getTime() > Date.now()),
  }));

  return <PasekAdmin products={products} codes={codes} />;
}
