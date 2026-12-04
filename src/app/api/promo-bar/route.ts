import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { buildBarMessages, getLiveCampaigns, type PromoBar } from "@/lib/promo";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * Publiczny odczyt paska promocyjnego.
 * `bar` — kolory i link (null, gdy pasek wyłączony lub nie ma czego pokazać),
 * `messages` — napisy do przewijania: własny tekst paska + wszystkie trwające promocje.
 */
export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.json({ bar: null, messages: [] });
  const supabase = createClient(url, key, { auth: { persistSession: false } });
  const [{ data }, campaigns] = await Promise.all([
    supabase.from("promo_bar").select("*").eq("id", 1).maybeSingle(),
    getLiveCampaigns(supabase),
  ]);
  const bar = (data as PromoBar | null) ?? null;
  const messages = bar?.enabled ? buildBarMessages(bar, campaigns) : [];
  return NextResponse.json(
    { bar: messages.length ? bar : null, messages },
    { headers: { "Cache-Control": "no-store" } },
  );
}
