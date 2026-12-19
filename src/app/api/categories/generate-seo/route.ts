import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAdultCategorySlugs } from "@/lib/adult";
import { generateCategorySeo } from "@/lib/categorySeoGen";

/**
 * POST /api/categories/generate-seo — panel admina: szkic treści SEO kategorii
 * (H1, meta title/description, opisy, FAQ) z Gemini. Nic nie zapisuje —
 * wypełnia formularz, admin przegląda i klika „Zapisz”.
 */
export const maxDuration = 60;

const schema = z.object({
  name: z.string().min(2).max(120),
  slug: z.string().min(2).max(80).regex(/^[a-z0-9-]+$/),
  notes: z.string().max(1000).optional(),
});

export async function POST(req: Request) {
  const supabase = createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (profile?.role !== "ADMIN") return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad_request" }, { status: 400 });
  const { name, slug, notes } = parsed.data;

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "Brak GEMINI_API_KEY na serwerze." }, { status: 500 });

  const [productsRes, catsRes, adult] = await Promise.all([
    supabase
      .from("shop_products")
      .select("title, price_grosze, sale_price_grosze")
      .eq("is_published", true)
      .or(`category.eq.${slug},categories.cs.{${slug}}`)
      .order("created_at", { ascending: false }),
    supabase.from("categories").select("slug, name").neq("is_visible", false).order("sort_order"),
    getAdultCategorySlugs(supabase),
  ]);

  try {
    const seo = await generateCategorySeo({
      apiKey,
      name,
      slug,
      notes,
      products: (productsRes.data ?? []).map((p) => ({
        title: p.title as string,
        priceGrosze: ((p.sale_price_grosze as number | null) ?? (p.price_grosze as number)) || 0,
      })),
      otherCategories: ((catsRes.data ?? []) as { slug: string; name: string }[]).filter(
        (c) => !adult.has(c.slug),
      ),
    });
    return NextResponse.json({ seo });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
