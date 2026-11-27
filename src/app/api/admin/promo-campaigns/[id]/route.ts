import { NextResponse } from "next/server";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { requireAdmin } from "@/lib/discount/requireAdmin";
import { campaignRow, saveCampaignProducts } from "../shared";

export const dynamic = "force-dynamic";

export async function PUT(req: Request, { params }: { params: { id: string } }) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  const body = await req.json().catch(() => ({}));
  const row = campaignRow(body);
  if (!row.title) return NextResponse.json({ error: "Podaj nazwę promocji." }, { status: 400 });

  const supabase = createSupabaseServiceClient();
  const { data, error } = await supabase
    .from("promo_campaigns")
    .update(row)
    .eq("id", params.id)
    .select()
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  const slugs = await saveCampaignProducts(supabase, params.id, body.product_slugs);
  return NextResponse.json({ campaign: { ...data, product_slugs: slugs } });
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  const supabase = createSupabaseServiceClient();
  const { error } = await supabase.from("promo_campaigns").delete().eq("id", params.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
