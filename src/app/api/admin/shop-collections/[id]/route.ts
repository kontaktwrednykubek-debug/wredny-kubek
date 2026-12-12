import { NextResponse } from "next/server";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { requireAdmin } from "@/lib/discount/requireAdmin";
import { shopCollectionRow, tableHint, validateShopCollection } from "@/lib/shopCollections";

export const dynamic = "force-dynamic";

export async function PUT(req: Request, { params }: { params: { id: string } }) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  const row = shopCollectionRow(await req.json().catch(() => ({})));
  const invalid = validateShopCollection(row);
  if (invalid) return NextResponse.json({ error: invalid }, { status: 400 });
  const supabase = createSupabaseServiceClient();
  const { data, error } = await supabase
    .from("shop_collections")
    .update(row)
    .eq("id", params.id)
    .select()
    .single();
  if (error) return NextResponse.json({ error: tableHint(error.message) }, { status: 400 });
  return NextResponse.json({ collection: data });
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  const supabase = createSupabaseServiceClient();
  const { error } = await supabase.from("shop_collections").delete().eq("id", params.id);
  if (error) return NextResponse.json({ error: tableHint(error.message) }, { status: 400 });
  return NextResponse.json({ ok: true });
}
