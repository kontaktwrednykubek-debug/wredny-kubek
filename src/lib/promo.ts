import type { SupabaseClient } from "@supabase/supabase-js";

export type PromoBar = {
  enabled: boolean;
  text: string;
  bg_color: string;
  text_color: string;
  show_countdown: boolean;
  ends_at: string | null;
  link: string;
};

export type PromoCampaign = {
  id: string;
  title: string;
  description: string | null;
  code: string | null;
  image_url: string | null;
  starts_at: string | null;
  ends_at: string | null;
  show_countdown: boolean;
  all_products: boolean;
  active: boolean;
  sort_order: number;
  created_at: string;
};

export const DEFAULT_PROMO_BAR: PromoBar = {
  enabled: false,
  text: "",
  bg_color: "#e11d48",
  text_color: "#ffffff",
  show_countdown: false,
  ends_at: null,
  link: "/promocje",
};

/** Pasek widoczny: włączony, ma tekst i (jeśli ma zegar) czas jeszcze nie minął. */
export function isBarLive(bar: PromoBar | null, now = Date.now()): boolean {
  if (!bar || !bar.enabled || !bar.text.trim()) return false;
  if (bar.show_countdown && bar.ends_at && new Date(bar.ends_at).getTime() <= now) return false;
  return true;
}

/** Promocja trwa: aktywna, już się zaczęła i jeszcze się nie skończyła. */
export function isCampaignLive(c: PromoCampaign, now = Date.now()): boolean {
  if (!c.active) return false;
  if (c.starts_at && new Date(c.starts_at).getTime() > now) return false;
  if (c.ends_at && new Date(c.ends_at).getTime() <= now) return false;
  return true;
}

/** Trwające promocje (posortowane). Brak tabeli → pusta lista. */
export async function getLiveCampaigns(supabase: SupabaseClient): Promise<PromoCampaign[]> {
  const { data, error } = await supabase
    .from("promo_campaigns")
    .select("*")
    .eq("active", true)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });
  if (error || !data) return [];
  return (data as PromoCampaign[]).filter((c) => isCampaignLive(c));
}

/** Trwające promocje z zegarem, które obejmują dany produkt. */
export async function getCampaignsForProduct(
  supabase: SupabaseClient,
  slug: string,
): Promise<PromoCampaign[]> {
  const live = (await getLiveCampaigns(supabase)).filter(
    (c) => c.show_countdown && c.ends_at,
  );
  if (!live.length) return [];
  const selected = live.filter((c) => !c.all_products).map((c) => c.id);
  let linked = new Set<string>();
  if (selected.length) {
    const { data } = await supabase
      .from("promo_campaign_products")
      .select("campaign_id")
      .eq("product_slug", slug)
      .in("campaign_id", selected);
    linked = new Set((data ?? []).map((r) => r.campaign_id as string));
  }
  return live.filter((c) => c.all_products || linked.has(c.id));
}
