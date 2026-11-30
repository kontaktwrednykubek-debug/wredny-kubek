import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * PATCH /api/admin/products/[slug]/pinned
 * Body: { pinned: boolean }
 * Przypina produkt na górze listy w sklepie (lub odpina).
 */
export async function PATCH(
  req: Request,
  { params }: { params: { slug: string } },
) {
  const supabase = createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  if (profile?.role !== "ADMIN") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const { pinned } = (await req.json().catch(() => ({}))) as { pinned?: boolean };
  if (typeof pinned !== "boolean") {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  const { error } = await supabase
    .from("shop_products")
    .update({ is_pinned: pinned, pinned_at: pinned ? new Date().toISOString() : null })
    .eq("slug", params.slug);

  if (error) {
    const missing = /is_pinned|pinned_at/.test(error.message);
    return NextResponse.json(
      {
        error: missing
          ? "Brak kolumny is_pinned w bazie — wklej migrację 0027_pinned_products.sql w SQL Editorze Supabase."
          : error.message,
      },
      { status: 500 },
    );
  }

  revalidatePath("/sklep", "layout");
  return NextResponse.json({ ok: true, pinned });
}
