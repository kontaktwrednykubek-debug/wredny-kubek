import type { SupabaseClient } from "@supabase/supabase-js";

type Body = Record<string, unknown>;

const iso = (v: unknown) => (v ? new Date(String(v)).toISOString() : null);
const text = (v: unknown, max: number) => {
  const s = String(v ?? "").trim().slice(0, max);
  return s || null;
};

/** Bezpieczny rekord promo_campaigns z danych formularza. */
export function campaignRow(b: Body) {
  return {
    title: String(b.title ?? "").trim().slice(0, 120),
    description: text(b.description, 2000),
    code: text(b.code, 60)?.toUpperCase() ?? null,
    image_url: text(b.image_url, 1000),
    starts_at: iso(b.starts_at),
    ends_at: iso(b.ends_at),
    show_countdown: Boolean(b.show_countdown),
    all_products: b.all_products !== false,
    active: Boolean(b.active),
    sort_order: Number.isFinite(Number(b.sort_order)) ? Number(b.sort_order) : 0,
  };
}

/** Zastępuje listę produktów promocji. Zwraca zapisane slugi. */
export async function saveCampaignProducts(
  supabase: SupabaseClient,
  campaignId: string,
  slugs: unknown,
): Promise<string[]> {
  const list = Array.isArray(slugs)
    ? Array.from(new Set(slugs.map(String).filter(Boolean))).slice(0, 2000)
    : [];
  await supabase.from("promo_campaign_products").delete().eq("campaign_id", campaignId);
  if (list.length) {
    await supabase
      .from("promo_campaign_products")
      .insert(list.map((product_slug) => ({ campaign_id: campaignId, product_slug })));
  }
  return list;
}
