import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PasekAdmin, type ProductOption } from "./PasekAdmin";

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

  return <PasekAdmin products={products} />;
}
