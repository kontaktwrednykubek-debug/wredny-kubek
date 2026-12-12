import { NextResponse } from "next/server";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { requireAdmin } from "@/lib/discount/requireAdmin";
import { tableHint } from "@/lib/shopCollections";

export const dynamic = "force-dynamic";

export async function PUT(req: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  const body = (await req.json().catch(() => ({}))) as { everyN?: unknown };
  const n = Math.round(Number(body.everyN));
  if (!Number.isFinite(n) || n < 2 || n > 30)
    return NextResponse.json({ error: "Podaj liczbę od 2 do 30." }, { status: 400 });
  const supabase = createSupabaseServiceClient();
  const { error } = await supabase
    .from("shop_collection_settings")
    .upsert({ id: 1, every_n: n });
  if (error) return NextResponse.json({ error: tableHint(error.message) }, { status: 400 });
  return NextResponse.json({ everyN: n });
}
