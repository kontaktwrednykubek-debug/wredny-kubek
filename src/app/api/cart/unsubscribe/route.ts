import { NextResponse } from "next/server";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

/**
 * GET/POST /api/cart/unsubscribe?token=… — wypisanie z przypomnień o koszyku
 * (link w mailu + nagłówek List-Unsubscribe-Post dla Gmaila).
 */
async function unsubscribe(req: Request) {
  const token = new URL(req.url).searchParams.get("token") ?? "";
  if (/^[0-9a-f-]{36}$/i.test(token)) {
    await createSupabaseServiceClient()
      .from("saved_carts")
      .update({ consent: false, consent_at: null })
      .eq("token", token);
  }
}

export async function GET(req: Request) {
  await unsubscribe(req);
  return NextResponse.redirect(new URL("/koszyk?wypisano=1", req.url));
}

export async function POST(req: Request) {
  await unsubscribe(req);
  return NextResponse.json({ ok: true });
}
