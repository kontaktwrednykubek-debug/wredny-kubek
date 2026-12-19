import { NextResponse } from "next/server";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { refreshSavedItems } from "@/lib/cart/refreshSavedItems";
import type { SavedCartItem } from "@/lib/cart/savedCarts";

/** GET /api/cart/restore?token=… — pozycje zapisanego koszyka (link z maila). */
export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("token") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(token)) return NextResponse.json({ items: [] });
  const db = createSupabaseServiceClient();
  const { data } = await db.from("saved_carts").select("items").eq("token", token).maybeSingle();
  // Aktualne ceny i bez wyprzedanych produktów.
  const items = await refreshSavedItems(db, (data?.items as SavedCartItem[]) ?? []);
  return NextResponse.json({ items });
}
