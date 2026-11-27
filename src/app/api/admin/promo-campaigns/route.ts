import { NextResponse } from "next/server";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { requireAdmin } from "@/lib/discount/requireAdmin";
import { campaignRow, saveCampaignProducts } from "./shared";

export const dynamic = "force-dynamic";

/** Lista promocji + produkty przypięte do każdej. */
export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  const supabase = createSupabaseServiceClient();
  const [{ data: campaigns, error }, { data: links }] = await Promise.all([
    supabase
      .from("promo_campaigns")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase.from("promo_campaign_products").select("campaign_id, product_slug"),
  ]);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const byCampaign = new Map<string, string[]>();
  for (const l of links ?? []) {
    const arr = byCampaign.get(l.campaign_id) ?? [];
    arr.push(l.product_slug);
    byCampaign.set(l.campaign_id, arr);
  }
  return NextResponse.json({
    campaigns: (campaigns ?? []).map((c) => ({ ...c, product_slugs: byCampaign.get(c.id) ?? [] })),
  });
}

export async function POST(req: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  const body = await req.json().catch(() => ({}));
  const row = campaignRow(body);
  if (!row.title) return NextResponse.json({ error: "Podaj nazwę promocji." }, { status: 400 });

  const supabase = createSupabaseServiceClient();
  const { data, error } = await supabase.from("promo_campaigns").insert(row).select().single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  const slugs = await saveCampaignProducts(supabase, data.id, body.product_slugs);
  return NextResponse.json({ campaign: { ...data, product_slugs: slugs } }, { status: 201 });
}
