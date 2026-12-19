import { NextResponse } from "next/server";
import { Resend } from "resend";
import { render } from "@react-email/render";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { resolveResendFrom, resolveResendTo } from "@/lib/email/sendOrderEmail";
import { AbandonedCartEmail } from "@/emails/AbandonedCartEmail";
import {
  REMIND_EVERY_DAYS,
  REMIND_FIRST_AFTER_HOURS,
  REMIND_MAX_COUNT,
  remindersSent,
  type SavedCartItem,
} from "@/lib/cart/savedCarts";
import { refreshSavedItems } from "@/lib/cart/refreshSavedItems";

/**
 * Cron (vercel.json, raz dziennie): przypomnienia o porzuconym koszyku —
 * pierwsze po 24 godz. bez zmian, drugie 28 dni później, trzecie po kolejnych
 * 28 dniach; potem koszyk jest usuwany z bazy. Tylko produkty nadal dostępne,
 * z aktualną ceną. Autoryzacja: Authorization: Bearer CRON_SECRET.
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
  const { data: rows, error } = await db
    .from("saved_carts")
    .select("id, email, items, token, updated_at, reminded_at")
    .eq("consent", true)
    .gt("item_count", 0)
    .lt("updated_at", new Date(now - REMIND_FIRST_AFTER_HOURS * 3600_000).toISOString())
    .order("updated_at", { ascending: true })
    .limit(300);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  // Komu wypada przypomnienie dziś; po komplecie przypomnień — usuń koszyk.
  let removed = 0;
  const due: typeof rows = [];
  for (const r of rows ?? []) {
    const sentCount = remindersSent(r.updated_at as string, r.reminded_at as string | null);
    const lastAt = r.reminded_at ? Date.parse(r.reminded_at as string) : 0;
    if (sentCount >= REMIND_MAX_COUNT) {
      if (now - lastAt >= REMIND_EVERY_DAYS * DAY) {
        await db.from("saved_carts").delete().eq("id", r.id);
        removed++;
      }
      continue;
    }
    if (sentCount === 0 || now - lastAt >= REMIND_EVERY_DAYS * DAY) due.push(r);
  }
  const carts = due.slice(0, 40);

  const resend = new Resend(apiKey);
  let sent = 0;
  let skipped = 0;
  for (const cart of carts) {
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
  return NextResponse.json({ checked: rows?.length ?? 0, due: due.length, sent, skipped, removed });
}
