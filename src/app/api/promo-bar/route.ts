import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { isBarLive, type PromoBar } from "@/lib/promo";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/** Publiczny odczyt paska promocyjnego (null, gdy wyłączony lub wygasł). */
export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.json({ bar: null });
  const supabase = createClient(url, key, { auth: { persistSession: false } });
  const { data } = await supabase.from("promo_bar").select("*").eq("id", 1).maybeSingle();
  const bar = (data as PromoBar | null) ?? null;
  return NextResponse.json(
    { bar: isBarLive(bar) ? bar : null },
    { headers: { "Cache-Control": "no-store" } },
  );
}
