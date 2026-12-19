"use client";

import * as React from "react";
import { useCart, type CartItem } from "./useCart";
import { useCartReminder } from "./useCartReminder";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Pozycje do zapisu na serwerze — bez gratisów i pól liczonych na żywo. */
function toSaved(items: CartItem[]) {
  return items
    .filter((i) => !i.isGratis && typeof i.productId === "string")
    .slice(0, 50)
    .map((i) => ({
      productId: i.productId,
      designId: i.designId ?? null,
      label: i.label,
      quantity: i.quantity,
      unitPriceGr: i.unitPriceGr,
      ...(i.previewUrl && !i.previewUrl.startsWith("data:") ? { previewUrl: i.previewUrl } : {}),
      ...(i.variant ? { variant: i.variant } : {}),
      ...(i.variantOptional ? { variantOptional: true } : {}),
      ...(i.isBox ? { isBox: true } : {}),
    }));
}

/**
 * Synchronizuje koszyk z serwerem (porzucone koszyki). Serwer zapisuje go
 * dla zalogowanych i dla gości, którzy wpisali e-mail w formularzu zamówienia.
 */
export function CartSync() {
  const items = useCart((s) => s.items);
  const email = useCartReminder((s) => s.email);
  const [hydrated, setHydrated] = React.useState(false);
  const lastSent = React.useRef<string | null>(null);

  React.useEffect(() => {
    const done = () => setHydrated(true);
    if (useCart.persist.hasHydrated() && useCartReminder.persist.hasHydrated()) done();
    const u1 = useCart.persist.onFinishHydration(() => {
      if (useCartReminder.persist.hasHydrated()) done();
    });
    const u2 = useCartReminder.persist.onFinishHydration(() => {
      if (useCart.persist.hasHydrated()) done();
    });
    return () => {
      u1();
      u2();
    };
  }, []);

  React.useEffect(() => {
    if (!hydrated) return;
    const guestEmail = EMAIL_RE.test(email.trim()) ? email.trim() : undefined;
    const payload = JSON.stringify({
      items: toSaved(items),
      ...(guestEmail ? { email: guestEmail } : {}),
    });
    if (payload === lastSent.current) return;
    const t = window.setTimeout(() => {
      lastSent.current = payload;
      fetch("/api/cart/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
        keepalive: true,
      }).catch(() => {
        lastSent.current = null;
      });
    }, 1500);
    return () => window.clearTimeout(t);
  }, [hydrated, items, email]);

  return null;
}
