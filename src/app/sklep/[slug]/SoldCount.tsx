import { Flame } from "lucide-react";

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
    <div className="inline-flex w-fit items-center gap-2 rounded-full bg-rose-500/10 px-3 py-1.5 text-sm font-medium text-rose-600 ring-1 ring-rose-500/30 dark:text-rose-400">
      <Flame className="h-4 w-4 shrink-0 fill-rose-500/20" />
      <span>
        <strong className="font-extrabold">{count}</strong>{" "}
        {pluralKupilo(count)} ten produkt
      </span>
    </div>
  );
}
