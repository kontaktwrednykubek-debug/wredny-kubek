import { NextResponse } from "next/server";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { requireAdmin } from "@/lib/discount/requireAdmin";
import { DEFAULT_PROMO_BAR } from "@/lib/promo";

export const dynamic = "force-dynamic";

const HEX = /^#[0-9a-fA-F]{6}$/;

export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  const supabase = createSupabaseServiceClient();
  const { data, error } = await supabase.from("promo_bar").select("*").eq("id", 1).maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ bar: data ?? DEFAULT_PROMO_BAR });
}

export async function PUT(req: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  const b = await req.json().catch(() => ({}));

  const row = {
    id: 1,
    enabled: Boolean(b.enabled),
    text: String(b.text ?? "").slice(0, 300),
    bg_color: HEX.test(b.bg_color) ? b.bg_color : DEFAULT_PROMO_BAR.bg_color,
    text_color: HEX.test(b.text_color) ? b.text_color : DEFAULT_PROMO_BAR.text_color,
    show_countdown: Boolean(b.show_countdown),
    ends_at: b.ends_at ? new Date(b.ends_at).toISOString() : null,
    link: String(b.link || "/promocje").slice(0, 300),
    updated_at: new Date().toISOString(),
  };

  const supabase = createSupabaseServiceClient();
  const { data, error } = await supabase.from("promo_bar").upsert(row).select().single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ bar: data });
}
