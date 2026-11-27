"use client";

import * as React from "react";
import { formatPrice } from "@/lib/utils";
import { applyPromoCode, type PromoCodePrice } from "@/lib/promo";
import { useRemaining } from "./Countdown";

/**
 * Cena z kodem promocji: przekreślona cena + cena po kodzie.
 * Po końcu promocji pokazuje zwykłą cenę.
 */
export function PromoPrice({ regularGr, promo }: { regularGr: number; promo: PromoCodePrice }) {
  const left = useRemaining(promo.endsAt);
  const ended = promo.endsAt != null && left != null && left <= 0;

  if (ended) {
    return (
      <span className="text-3xl font-extrabold text-primary">{formatPrice(regularGr)}</span>
    );
  }

  const promoGr = applyPromoCode(regularGr, promo);
  const label = promo.type === "percent" ? `-${promo.value}%` : `-${formatPrice(promo.value)}`;

  return (
    <span className="flex flex-col gap-1">
      <span className="flex flex-wrap items-baseline gap-2">
        <span className="text-lg text-muted-foreground line-through">{formatPrice(regularGr)}</span>
        <span className="text-3xl font-extrabold text-rose-600">{formatPrice(promoGr)}</span>
        <span className="rounded-full bg-rose-600 px-2 py-0.5 text-xs font-bold text-white">
          {label}
        </span>
      </span>
      <span className="text-sm text-muted-foreground">
        z kodem{" "}
        <span className="rounded border border-dashed border-rose-500/60 px-1.5 py-0.5 font-mono font-bold text-rose-600">
          {promo.code}
        </span>{" "}
        w koszyku
      </span>
    </span>
  );
}
