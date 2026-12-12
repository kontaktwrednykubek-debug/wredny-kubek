import { NextResponse } from "next/server";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { requireAdmin } from "@/lib/discount/requireAdmin";
import {
  DEFAULT_EVERY_N,
  shopCollectionRow,
  tableHint,
  validateShopCollection,
} from "@/lib/shopCollections";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  const supabase = createSupabaseServiceClient();
  const [list, settings] = await Promise.all([
    supabase
      .from("shop_collections")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase.from("shop_collection_settings").select("every_n").eq("id", 1).maybeSingle(),
  ]);
  if (list.error) return NextResponse.json({ error: tableHint(list.error.message) }, { status: 500 });
  return NextResponse.json({
    collections: list.data ?? [],
    everyN: (settings.data?.every_n as number | undefined) ?? DEFAULT_EVERY_N,
  });
}

export async function POST(req: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  const row = shopCollectionRow(await req.json().catch(() => ({})));
  const invalid = validateShopCollection(row);
  if (invalid) return NextResponse.json({ error: invalid }, { status: 400 });
  const supabase = createSupabaseServiceClient();
  const { data, error } = await supabase.from("shop_collections").insert(row).select().single();
  if (error) return NextResponse.json({ error: tableHint(error.message) }, { status: 400 });
  return NextResponse.json({ collection: data }, { status: 201 });
}
