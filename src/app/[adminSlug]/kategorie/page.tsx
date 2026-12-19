import { createSupabaseServerClient } from "@/lib/supabase/server";
import { KategorieAdmin, type CategoryRow } from "./KategorieAdmin";

export const metadata = { title: "Kategorie" };

export default async function KategoriePage() {
  const supabase = createSupabaseServerClient();
  const { data } = await supabase
    .from("categories")
    .select("*")
    .order("sort_order", { ascending: true });

  const categories: CategoryRow[] = (data ?? []).map((c) => ({
    id: c.id as string,
    slug: c.slug as string,
    name: c.name as string,
    description: (c.description as string) ?? "",
    long_description: (c.long_description as string | null) ?? null,
    meta_description: (c.meta_description as string | null) ?? null,
    meta_title: (c.meta_title as string | null) ?? null,
    seo_h1: (c.seo_h1 as string | null) ?? null,
    faq: (c.faq as string | null) ?? null,
    image_url: (c.image_url as string | null) ?? null,
    parent_id: (c.parent_id as string | null) ?? null,
    sort_order: (c.sort_order as number) ?? 100,
    is_visible: (c.is_visible as boolean | null) ?? true,
    is_adult: (c.is_adult as boolean | null) ?? false,
  }));

  return <KategorieAdmin categories={categories} />;
}
