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

/** Jeden napis na pasku (pasek przewija je po kolei). */
export type PromoBarMessage = {
  text: string;
  /** Zegar do tej chwili; null = bez zegara. */
  ends_at: string | null;
  link: string;
};

/**
 * Napisy paska: najpierw własny tekst paska (jeśli jest i nie wygasł), potem
 * wszystkie trwające promocje. Ten sam napis pokazujemy tylko raz.
 */
export function buildBarMessages(
  bar: PromoBar,
  campaigns: PromoCampaign[],
  now = Date.now(),
): PromoBarMessage[] {
  const out: PromoBarMessage[] = [];
  const seen = new Set<string>();
  const push = (m: PromoBarMessage) => {
    const key = m.text.trim().toLowerCase();
    if (!key || seen.has(key)) return;
    seen.add(key);
    out.push(m);
  };
  if (isBarLive(bar, now)) {
    push({
      text: bar.text.trim(),
      ends_at: bar.show_countdown ? bar.ends_at : null,
      link: bar.link,
    });
  }
  for (const c of campaigns) {
    if (!isCampaignLive(c, now)) continue;
    const text = c.code ? `${c.title.trim()} — kod ${c.code}` : c.title.trim();
    // Ten sam tytuł co napis paska → pomijamy (nawet z dopisanym kodem).
    if (seen.has(c.title.trim().toLowerCase())) continue;
    push({ text, ends_at: c.show_countdown ? c.ends_at : null, link: "/promocje" });
  }
  return out;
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

/** Trwające promocje, które obejmują dany produkt. */
export async function getCampaignsForProduct(
  supabase: SupabaseClient,
  slug: string,
): Promise<PromoCampaign[]> {
  const live = await getLiveCampaigns(supabase);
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

/** Rabat z kodu promocji, który da się pokazać jako cenę (procent lub kwota). */
export type PromoCodePrice = {
  code: string;
  type: "percent" | "fixed";
  /** percent: 1–100, fixed: grosze */
  value: number;
  /** Koniec promocji — po nim cena wraca do normalnej. */
  endsAt: string | null;
};

/**
 * Szuka w Rabatach aktywnego, ważnego kodu promocji (pierwszej z kodem).
 * Wymaga klienta z dostępem do discount_codes (service role).
 */
export async function getPromoCodePrice(
  service: SupabaseClient,
  campaigns: PromoCampaign[],
): Promise<PromoCodePrice | null> {
  const withCode = campaigns.filter((c) => c.code?.trim());
  const codes = withCode.map((c) => c.code!.trim().toUpperCase());
  if (!codes.length) return null;
  const { data } = await service
    .from("discount_codes")
    .select("code, type, value, active, valid_from, valid_until, max_uses, times_used")
    .in("code", codes);
  const now = Date.now();
  for (const code of codes) {
    const dc = (data ?? []).find((r) => r.code === code);
    if (!dc || !dc.active || !dc.value) continue;
    if (dc.type !== "percent" && dc.type !== "fixed") continue;
    if (dc.valid_from && new Date(dc.valid_from).getTime() > now) continue;
    if (dc.valid_until && new Date(dc.valid_until).getTime() <= now) continue;
    if (dc.max_uses != null && dc.times_used >= dc.max_uses) continue;
    const camp = withCode.find((c) => c.code!.trim().toUpperCase() === code);
    return { code, type: dc.type, value: dc.value, endsAt: camp?.ends_at ?? null };
  }
  return null;
}

/** Cena po kodzie (nie mniej niż 0). */
export function applyPromoCode(priceGr: number, promo: PromoCodePrice): number {
  if (promo.type === "percent") {
    const pct = Math.max(1, Math.min(100, promo.value));
    return Math.max(0, Math.round((priceGr * (100 - pct)) / 100));
  }
  return Math.max(0, priceGr - promo.value);
}
