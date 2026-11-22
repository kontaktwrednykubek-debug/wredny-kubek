"use client";

import { Printer } from "lucide-react";
import { printOrderSlips, type PrintableOrder } from "./printOrders";

export function PrintOrderButton({ order }: { order: PrintableOrder }) {
  return (
    <button
      type="button"
      onClick={() => printOrderSlips([order])}
      title="Drukuj to zamówienie"
      className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium hover:bg-muted"
    >
      <Printer className="h-3.5 w-3.5" />
      Drukuj
    </button>
  );
}
