import { NextResponse } from "next/server";
import { Resend } from "resend";
import { render } from "@react-email/render";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { resolveResendFrom, resolveResendTo } from "@/lib/email/sendOrderEmail";
import { AbandonedCartEmail } from "@/emails/AbandonedCartEmail";
import {
  REMIND_EVERY_DAYS,
  REMIND_FIRST_AFTER_DAYS,
  REMIND_STOP_AFTER_DAYS,
  type SavedCartItem,
} from "@/lib/cart/savedCarts";
import { refreshSavedItems } from "@/lib/cart/refreshSavedItems";

/**
 * Cron (vercel.json, raz dziennie): przypomnienie o porzuconym koszyku mniej
 * więcej raz w miesiącu — pierwsze po REMIND_FIRST_AFTER_DAYS dniach bez
 * zmian, kolejne co REMIND_EVERY_DAYS dni, do REMIND_STOP_AFTER_DAYS dni.
 * Tylko produkty nadal dostępne, z aktualną ceną. Autoryzacja: Bearer CRON_SECRET.
 */
export const maxDuration = 60;

const DAY = 86400_000;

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
    .select("id, email, items, token")
    .eq("consent", true)
    .gt("item_count", 0)
    .lt("updated_at", new Date(now - REMIND_FIRST_AFTER_DAYS * DAY).toISOString())
    .gt("updated_at", new Date(now - REMIND_STOP_AFTER_DAYS * DAY).toISOString())
    .or(`reminded_at.is.null,reminded_at.lt.${new Date(now - REMIND_EVERY_DAYS * DAY).toISOString()}`)
    .limit(40);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const resend = new Resend(apiKey);
  let sent = 0;
  let skipped = 0;
  for (const cart of carts ?? []) {
    const items = await refreshSavedItems(db, (cart.items as SavedCartItem[]) ?? []);
    if (!items.length) {
      // Wszystko wyprzedane / wycofane — nie ma o czym przypominać.
      await db.from("saved_carts").update({ reminded_at: new Date().toISOString() }).eq("id", cart.id);
      skipped++;
      continue;
    }
    const totalGr = items.reduce((s, i) => s + i.quantity * i.unitPriceGr, 0);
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
        totalGr,
        cartUrl: `${appUrl}/koszyk?przywroc=${cart.token}`,
        unsubscribeUrl,
      }),
    );
    const { error: sendErr } = await resend.emails.send({
      from: resolveResendFrom(),
      to: resolveResendTo(cart.email as string),
      subject: "Twoje kubki wciąż czekają w koszyku ☕",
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
  return NextResponse.json({ checked: carts?.length ?? 0, sent, skipped });
}
