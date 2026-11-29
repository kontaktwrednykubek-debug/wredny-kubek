import { formatPrice } from "@/lib/utils";

/** Paleta serii — czytelna w jasnym i ciemnym motywie. */
export const SERIES_COLORS = [
  "hsl(184 61% 50%)", // turkus (kolor sklepu)
  "hsl(38 92% 55%)", // bursztyn
  "hsl(262 60% 62%)", // fiolet
  "hsl(346 75% 60%)", // róż
  "hsl(199 85% 55%)", // błękit
  "hsl(84 60% 48%)", // limonka
  "hsl(24 90% 58%)", // pomarańcz
  "hsl(220 12% 55%)", // szary (reszta)
];

/**
 * Rodzaj wartości na wykresie. Przekazujemy nazwę, a nie funkcję, bo
 * wykresy są komponentami klienckimi (funkcji nie da się przesłać z serwera).
 */
export type ValueKind = "money" | "orders" | "units";

export function formatValue(kind: ValueKind, n: number): string {
  if (kind === "money") return formatPrice(Math.round(n));
  return `${Math.round(n)} ${kind === "orders" ? "zam." : "szt."}`;
}

/** Krótki zapis na osi: 1 200 zł → „1,2 tys.”, 350 zł → „350 zł”. */
export function formatAxis(kind: ValueKind, n: number): string {
  if (kind !== "money") return String(Math.round(n));
  const zl = n / 100;
  if (zl >= 1000) return `${(zl / 1000).toLocaleString("pl-PL", { maximumFractionDigits: 1 })} tys.`;
  return `${Math.round(zl)} zł`;
}
