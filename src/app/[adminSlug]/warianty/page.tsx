import { createSupabaseServerClient } from "@/lib/supabase/server";
import { WariantyAdmin, type CupColorVariant } from "./WariantyAdmin";
import { kindOf, selectWithDescription } from "@/lib/cupVariants";

export const metadata = { title: "Warianty" };

export default async function WariantyPage() {
  const supabase = createSupabaseServerClient();
  const { data } = await selectWithDescription<any[]>((cols) =>
    supabase.from("cup_color_variants").select(cols).order("sort_order", { ascending: true }),
  );

  const variants: CupColorVariant[] = (data ?? []).map((v) => ({
    id: v.id as string,
    name: v.name as string,
    image_url: (v.image_url as string | null) ?? null,
    sort_order: (v.sort_order as number) ?? 100,
    stock_count: (v.stock_count as number) ?? 0,
    price_grosze: (v.price_grosze as number | null) ?? null,
    materials: (v.materials as string[] | null) ?? [],
    extra_info: (v.extra_info as string[] | null) ?? [],
    description: (v.description as string | null) ?? null,
    kind: kindOf(v),
  }));

  return <WariantyAdmin variants={variants} />;
}
