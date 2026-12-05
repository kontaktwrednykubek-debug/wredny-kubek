import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { isPopupLive, type Popup } from "@/lib/popups";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/** Publiczny odczyt: pierwsze trwające okienko (null, gdy brak). */
export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.json({ popup: null });
  const supabase = createClient(url, key, { auth: { persistSession: false } });
  const { data } = await supabase
    .from("popups")
    .select("*")
    .eq("active", true)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });
  const popup = ((data as Popup[] | null) ?? []).find((p) => isPopupLive(p)) ?? null;
  return NextResponse.json({ popup }, { headers: { "Cache-Control": "no-store" } });
}
