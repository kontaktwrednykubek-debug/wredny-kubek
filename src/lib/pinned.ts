import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Slugi przypiętych produktów → znacznik czasu przypięcia (ms).
 * Osobne zapytanie (nie w głównym select), żeby sklep działał nawet zanim
 * migracja 0027 zostanie wklejona — wtedy po prostu nic nie jest przypięte.
 */
export async function fetchPinnedSlugs(
  supabase: SupabaseClient,
): Promise<Map<string, number>> {
  const { data, error } = await supabase
    .from("shop_products")
    .select("slug, pinned_at")
    .eq("is_pinned", true);
  const map = new Map<string, number>();
  if (error || !data) return map;
  for (const row of data as { slug: string; pinned_at: string | null }[]) {
    map.set(row.slug, row.pinned_at ? Date.parse(row.pinned_at) : 0);
  }
  return map;
}

/**
 * Przypięte na górę (najświeżej przypięte pierwsze), reszta w dotychczasowej
 * kolejności (sort jest stabilny).
 */
export function sortPinnedFirst<T extends { slug: string }>(
  items: T[],
  pinned: Map<string, number>,
): T[] {
  if (!pinned.size) return items;
  return [...items].sort((a, b) => {
    const pa = pinned.get(a.slug);
    const pb = pinned.get(b.slug);
    if (pa === undefined && pb === undefined) return 0;
    if (pa === undefined) return 1;
    if (pb === undefined) return -1;
    return pb - pa;
  });
}
