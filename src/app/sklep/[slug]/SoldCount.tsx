import { Users } from "lucide-react";

/** 1 osoba kupiła · 2–4 osoby kupiły · 5+ osób kupiło (22, 23, 24 → kupiły). */
function pluralKupilo(n: number): string {
  if (n === 1) return "osoba kupiła";
  const lastTwo = n % 100;
  const last = n % 10;
  if (last >= 2 && last <= 4 && (lastTwo < 10 || lastTwo >= 20)) return "osoby kupiły";
  return "osób kupiło";
}

/**
 * „X osób kupiło ten produkt" — prawdziwa liczba kupujących z opłaconych
 * zamówień (shop_products.sold_count, liczone w bazie — migracja 0035).
 * Przy zerze nic nie pokazujemy.
 */
export function SoldCount({ count }: { count: number }) {
  if (!count || count < 1) return null;
  return (
    <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
      <Users className="h-4 w-4 shrink-0" />
      <span>
        <strong className="font-semibold text-foreground">{count}</strong>{" "}
        {pluralKupilo(count)} ten produkt
      </span>
    </p>
  );
}
