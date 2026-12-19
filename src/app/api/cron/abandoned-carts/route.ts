import { NextResponse } from "next/server";
import { Resend } from "resend";
import { render } from "@react-email/render";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { resolveResendFrom, resolveResendTo } from "@/lib/email/sendOrderEmail";
import { AbandonedCartEmail } from "@/emails/AbandonedCartEmail";
import { REMIND_AFTER_HOURS, REMIND_MAX_AGE_DAYS, type SavedCartItem } from "@/lib/cart/savedCarts";

/**
 * Cron (vercel.json): jedno przypomnienie o porzuconym koszyku — tylko
 * koszyki ze zgodą, bez zmian od REMIND_AFTER_HOURS godzin, nie starsze niż
 * REMIND_MAX_AGE_DAYS dni. Autoryzacja: Authorization: Bearer CRON_SECRET.
 */
export const maxDuration = 60;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "RESEND_API_KEY missing" }, { status: 500 });

  const appUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "https://wrednykubek.pl").replace(/\/$/, "");
  const now = Date.now();
  const db = createSupabaseServiceClient();
  const { data: carts, error } = await db
    .from("saved_carts")
    .select("id, email, items, total_grosze, token")
    .eq("consent", true)
    .is("reminded_at", null)
    .gt("item_count", 0)
    .lt("updated_at", new Date(now - REMIND_AFTER_HOURS * 3600_000).toISOString())
    .gt("updated_at", new Date(now - REMIND_MAX_AGE_DAYS * 86400_000).toISOString())
    .limit(40);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const resend = new Resend(apiKey);
  let sent = 0;
  for (const cart of carts ?? []) {
    const items = (cart.items as SavedCartItem[]) ?? [];
    const unsubscribeUrl = `${appUrl}/api/cart/unsubscribe?token=${cart.token}`;
    const html = await render(
      AbandonedCartEmail({
        logoUrl: `${appUrl}/wk.svg`,
        items: items.map((i) => ({
          label: i.label,
          quantity: i.quantity,
          unitPriceGr: i.unitPriceGr,
          // Oryginał (nie .webp) — Outlook nie wyświetla WebP.
          imageUrl: i.previewUrl ? (i.previewUrl.startsWith("/") ? `${appUrl}${i.previewUrl}` : i.previewUrl) : undefined,
        })),
        totalGr: cart.total_grosze as number,
        cartUrl: `${appUrl}/koszyk?przywroc=${cart.token}`,
        unsubscribeUrl,
      }),
    );
    const { error: sendErr } = await resend.emails.send({
      from: resolveResendFrom(),
      to: resolveResendTo(cart.email as string),
      subject: "Twój kubek wciąż czeka w koszyku ☕",
      html,
      headers: {
        "List-Unsubscribe": `<${unsubscribeUrl}>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
    });
    if (sendErr) {
      console.error("[cron/abandoned-carts] send failed", cart.id, sendErr);
      continue;
    }
    await db.from("saved_carts").update({ reminded_at: new Date().toISOString() }).eq("id", cart.id);
    sent++;
  }
  return NextResponse.json({ checked: carts?.length ?? 0, sent });
}
