import { NextResponse } from "next/server";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

/** GET /api/cart/restore?token=… — pozycje zapisanego koszyka (link z maila). */
export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("token") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(token)) return NextResponse.json({ items: [] });
  const { data } = await createSupabaseServiceClient()
    .from("saved_carts")
    .select("items")
    .eq("token", token)
    .maybeSingle();
  return NextResponse.json({ items: (data?.items as unknown[]) ?? [] });
}
