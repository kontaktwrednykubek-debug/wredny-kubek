import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { isPopupLive, type Popup } from "@/lib/popups";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * Publiczny odczyt: pierwsze trwające okienko (null, gdy brak).
 * ?podglad=1 — pierwsze okienko z listy niezależnie od dat i włącznika
 * (przycisk „Podgląd na stronie” w panelu).
 */
export async function GET(req: Request) {
  const preview = new URL(req.url).searchParams.get("podglad") === "1";
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.json({ popup: null });
  const supabase = createClient(url, key, { auth: { persistSession: false } });
  let q = supabase.from("popups").select("*");
  if (!preview) q = q.eq("active", true);
  const { data } = await q
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });
  const list = (data as Popup[] | null) ?? [];
  const popup = preview ? list[0] ?? null : list.find((p) => isPopupLive(p)) ?? null;
  return NextResponse.json({ popup }, { headers: { "Cache-Control": "no-store" } });
}
