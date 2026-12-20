import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { cartTotals, normalizeEmail, savedCartItemSchema } from "@/lib/cart/savedCarts";

/**
 * POST /api/cart/sync — zapis koszyka na serwerze (porzucone koszyki).
 * Zalogowany: adres z konta. Gość: e-mail wpisany w formularzu zamówienia.
 * Przypomnienia są włączone domyślnie; link „wypisz” w mailu je wyłącza
 * (consent = false zostaje dla tego klienta). Pusty koszyk = usunięcie wpisu.
 */
const schema = z.object({
  items: z.array(savedCartItemSchema).max(50),
  email: z.string().email().max(254).optional(),
});

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad_request" }, { status: 400 });
  const { items } = parsed.data;

  const supabase = createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let cartKey: string;
  let email: string;
  if (user?.email) {
    cartKey = `u:${user.id}`;
    email = normalizeEmail(user.email);
  } else if (parsed.data.email) {
    email = normalizeEmail(parsed.data.email);
    cartKey = `e:${email}`;
  } else {
    return NextResponse.json({ saved: false });
  }

  const db = createSupabaseServiceClient();

  if (items.length === 0) {
    // Opróżniamy zamiast usuwać — zostaje wybór „wypisz” klienta.
    await db.from("saved_carts").update({ items: [], item_count: 0, total_grosze: 0, reminded_at: null }).eq("cart_key", cartKey);
    return NextResponse.json({ saved: false });
  }

  const { data: existing } = await db
    .from("saved_carts")
    .select("items, consent")
    .eq("cart_key", cartKey)
    .maybeSingle();

  // jsonb w Postgresie zmienia kolejność kluczy — porównujemy po posortowaniu.
  const itemsChanged = stableJson(existing?.items ?? null) !== stableJson(items);
  const row: Record<string, unknown> = {
    cart_key: cartKey,
    user_id: user?.id ?? null,
    email,
    items,
    ...cartTotals(items),
  };
  // „Ostatnia zmiana” tylko przy zmianie zawartości — samo przeglądanie
  // sklepu nie odsuwa przypomnienia.
  if (itemsChanged || !existing) row.updated_at = new Date().toISOString();
  // Nowy koszyk: przypomnienie włączone. Istniejący: zostaje wybór klienta
  // (po kliknięciu „wypisz” consent = false).
  if (!existing) {
    row.consent = true;
    row.consent_at = new Date().toISOString();
  }

  const { error } = await db.from("saved_carts").upsert(row, { onConflict: "cart_key" });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ saved: true });
}

function stableJson(v: unknown): string {
  return JSON.stringify(v, (_k, val) =>
    val && typeof val === "object" && !Array.isArray(val)
      ? Object.fromEntries(Object.keys(val).sort().map((k) => [k, (val as Record<string, unknown>)[k]]))
      : val,
  );
}
