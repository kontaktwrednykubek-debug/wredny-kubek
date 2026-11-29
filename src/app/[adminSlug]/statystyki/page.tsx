import Link from "next/link";
import {
  ArrowDownRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Coins,
  Package,
  Receipt,
  ShoppingBag,
  Ticket,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatPrice } from "@/lib/utils";
import { Bars3D, Legend, Pie3D } from "./charts";
import { SERIES_COLORS } from "./chartTheme";
import {
  PAID_STATUSES,
  Tally,
  MONTHS_PL,
  MONTHS_SHORT,
  WEEKDAYS_PL,
  bucketIndex,
  bucketsFor,
  capacityOf,
  inPeriod,
  normalizeCity,
  parsePeriod,
  pctChange,
  periodLabel,
  queryRange,
  refKey,
  shift,
  warsaw,
  type Period,
  type Ranked,
} from "@/lib/stats";

export const metadata = { title: "Statystyki" };
export const dynamic = "force-dynamic";

type OrderRow = {
  id: string;
  group_id: string | null;
  product_id: string;
  label: string | null;
  variant_color: string | null;
  amount_grosze: number;
  quantity: number | null;
  discount_grosze: number | null;
  discount_code_id: string | null;
  shipping_info: { city?: string } | null;
  created_at: string;
};

const ORDER_COLS =
  "id, group_id, product_id, label, variant_color, amount_grosze, quantity, discount_grosze, discount_code_id, shipping_info, created_at";

type Supabase = ReturnType<typeof createSupabaseServerClient>;

/** Opłacone zamówienia z zakresu — stronicowane (Supabase zwraca max 1000 wierszy). */
async function fetchPaidOrders(supabase: Supabase, from: string, to: string, cols = ORDER_COLS) {
  const all: OrderRow[] = [];
  const PAGE = 1000;
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await supabase
      .from("orders")
      .select(cols)
      .in("status", PAID_STATUSES)
      .gte("created_at", from)
      .lt("created_at", to)
      .order("created_at", { ascending: true })
      .range(offset, offset + PAGE - 1);
    if (error) throw new Error(error.message);
    all.push(...((data ?? []) as unknown as OrderRow[]));
    if (!data || data.length < PAGE) break;
  }
  return all;
}

function summarize(rows: OrderRow[]) {
  const groups = new Set(rows.map((o) => o.group_id ?? o.id));
  const gross = rows.reduce((s, o) => s + (o.amount_grosze ?? 0), 0);
  const discount = rows.reduce((s, o) => s + (o.discount_grosze ?? 0), 0);
  const units = rows.reduce((s, o) => s + (o.quantity ?? 1), 0);
  const revenue = gross - discount;
  return {
    orders: groups.size,
    revenue,
    discount,
    units,
    avgBasket: groups.size ? Math.round(revenue / groups.size) : 0,
  };
}

export default async function StatystykiPage({
  params,
  searchParams,
}: {
  params: { adminSlug: string };
  searchParams: { okres?: string; d?: string };
}) {
  const supabase = createSupabaseServerClient();
  const { period, ref } = parsePeriod(searchParams.okres, searchParams.d);
  const prevRef = shift(period, ref, -1);
  const nextRef = shift(period, ref, 1);

  // Jedno zapytanie obejmuje okres bieżący i poprzedni (do porównania).
  const range = { from: queryRange(period, prevRef).from, to: queryRange(period, ref).to };

  // Porównanie lat: wybrany rok i dwa poprzednie, miesiąc po miesiącu.
  const years = [ref.y - 2, ref.y - 1, ref.y];
  const yearsRange = {
    from: queryRange("rok", { y: years[0], m: 1, d: 1 }).from,
    to: queryRange("rok", { y: ref.y, m: 1, d: 1 }).to,
  };

  const [rows, yearRows, productsQ, categoriesQ, colorsQ, codesQ] = await Promise.all([
    fetchPaidOrders(supabase, range.from, range.to),
    fetchPaidOrders(supabase, yearsRange.from, yearsRange.to, "id, amount_grosze, discount_grosze, created_at"),
    supabase.from("shop_products").select("slug, title, category, categories"),
    supabase.from("categories").select("slug, name"),
    supabase.from("cup_color_variants").select("id, name"),
    supabase.from("discount_codes").select("id, code"),
  ]);

  const withDate = rows.map((o) => ({ o, w: warsaw(new Date(o.created_at)) }));
  const current = withDate.filter((x) => inPeriod(period, ref, x.w));
  const previous = withDate.filter((x) => inPeriod(period, prevRef, x.w));
  const now = summarize(current.map((x) => x.o));
  const prev = summarize(previous.map((x) => x.o));

  // Słowniki nazw
  const products = new Map(
    (productsQ.data ?? []).map((p) => [
      p.slug as string,
      {
        title: p.title as string,
        // Główna kategoria = pierwsza zaznaczona w formularzu (pole `category`).
        mainCat:
          ((p.category as string | null) || (p.categories as string[] | null)?.[0] || null),
      },
    ]),
  );
  const catNames = new Map((categoriesQ.data ?? []).map((c) => [c.slug as string, c.name as string]));
  const colorNames = new Map((colorsQ.data ?? []).map((c) => [c.id as string, c.name as string]));
  const codeNames = new Map((codesQ.data ?? []).map((c) => [c.id as string, c.code as string]));

  // Wykres przychodu
  const buckets = bucketsFor(period, ref);
  // Pełne nazwy słupków do dymka.
  const WD_SHORT = ["nd", "pon", "wt", "śr", "czw", "pt", "sob"];
  const bucketTips = buckets.map((b, i) => {
    if (period === "dzien") return `${i}:00–${i}:59`;
    if (period === "miesiac") {
      const wd = new Date(Date.UTC(ref.y, ref.m - 1, i + 1)).getUTCDay();
      return `${WD_SHORT[wd]}, ${i + 1} ${MONTHS_SHORT[ref.m - 1]} ${ref.y}`;
    }
    return `${MONTHS_PL[i]} ${ref.y}`;
  });
  const series = buckets.map(() => 0);
  // Rankingi
  const byProduct = new Tally();
  // Każdy produkt liczony raz — tylko w swojej głównej kategorii.
  const byCategory = new Tally();
  const byColor = new Tally();
  const byCapacity = new Tally();
  const byCity = new Tally();
  const byCode = new Tally();
  const weekday = WEEKDAYS_PL.map(() => 0);
  const hours = Array.from({ length: 24 }, () => 0);
  const seenGroups = new Set<string>();

  // Rabat jest zapisany przy pierwszej pozycji koszyka — rozkładamy go
  // proporcjonalnie na wszystkie pozycje, żeby kwoty w rankingach były po rabacie.
  const groupGross = new Map<string, number>();
  const groupDiscount = new Map<string, number>();
  for (const { o } of current) {
    const g = o.group_id ?? o.id;
    groupGross.set(g, (groupGross.get(g) ?? 0) + (o.amount_grosze ?? 0));
    groupDiscount.set(g, (groupDiscount.get(g) ?? 0) + (o.discount_grosze ?? 0));
  }
  const netOf = (o: OrderRow) => {
    const g = o.group_id ?? o.id;
    const gross = groupGross.get(g) ?? 0;
    const disc = groupDiscount.get(g) ?? 0;
    const a = o.amount_grosze ?? 0;
    return gross > 0 ? a - (disc * a) / gross : a;
  };

  for (const { o, w } of current) {
    const qty = o.quantity ?? 1;
    const amount = netOf(o);
    series[bucketIndex(period, w)] += amount - (o.discount_grosze ?? 0);

    const slug = o.product_id.startsWith("shop:") ? o.product_id.slice(5) : null;
    const product = slug ? products.get(slug) : null;
    const productLabel = product?.title ?? (slug ? o.label ?? slug : "Projekt własny (edytor)");
    byProduct.add(slug ?? o.product_id, productLabel, qty, amount);

    const c = product?.mainCat ?? (slug ? "bez-kategorii" : "projekt-wlasny");
    const catName =
      catNames.get(c) ??
      (c === "projekt-wlasny" ? "Projekt własny" : c === "merch" ? "Do personalizacji" : c === "bez-kategorii" ? "Bez kategorii" : c);
    byCategory.add(c, catName, qty, amount);

    if (o.variant_color) {
      const colorName = colorNames.get(o.variant_color) ?? "Usunięty kolor";
      byColor.add(o.variant_color, colorName, qty, amount);
      const cap = capacityOf(colorName);
      if (cap) byCapacity.add(cap, cap, qty, amount);
    }

    // Miasto, kod, pora zakupu — liczone raz na zamówienie (koszyk).
    const g = o.group_id ?? o.id;
    if (!seenGroups.has(g)) {
      seenGroups.add(g);
      const city = normalizeCity(o.shipping_info?.city);
      if (city) byCity.add(city, city, 1, 0);
      weekday[w.wd] += 1;
      hours[w.h] += 1;
    }
    if (o.discount_code_id) {
      const code = codeNames.get(o.discount_code_id) ?? "Usunięty kod";
      byCode.add(o.discount_code_id, code, 1, o.discount_grosze ?? 0);
    }
  }
  // Miasta: przychód z wszystkich pozycji zamówienia.
  for (const { o } of current) {
    const city = normalizeCity(o.shipping_info?.city);
    if (city) byCity.add(city, city, 0, (o.amount_grosze ?? 0) - (o.discount_grosze ?? 0));
  }

  // Przychód miesięczny per rok
  const yearSeries = years.map((y) => ({ name: String(y), values: MONTHS_SHORT.map(() => 0) }));
  for (const o of yearRows) {
    const w = warsaw(new Date(o.created_at));
    const yi = years.indexOf(w.y);
    if (yi >= 0) yearSeries[yi].values[w.m - 1] += (o.amount_grosze ?? 0) - (o.discount_grosze ?? 0);
  }
  const yearTotals = yearSeries.map((s) => s.values.reduce((a, b) => a + b, 0));

  const base = `/${params.adminSlug}/statystyki`;
  const href = (p: Period, r = ref) => `${base}?okres=${p}&d=${refKey(p, r)}`;
  const today = warsaw(new Date());
  const isFuture = refKey(period, nextRef) > refKey(period, { y: today.y, m: today.m, d: today.d });
  const prevName = period === "dzien" ? "poprzedni dzień" : period === "miesiac" ? "poprzedni miesiąc" : "poprzedni rok";

  return (
    <div className="min-w-0 space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Statystyki sprzedaży</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Tylko opłacone zamówienia. Przychód po rabatach, bez kosztów dostawy.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-border bg-card p-1 text-sm">
            {(
              [
                ["dzien", "Dzień"],
                ["miesiac", "Miesiąc"],
                ["rok", "Rok"],
              ] as const
            ).map(([p, label]) => (
              <Link
                key={p}
                href={href(p)}
                className={`rounded-lg px-3 py-1.5 font-medium transition ${
                  period === p ? "bg-primary text-primary-foreground" : "hover:bg-muted"
                }`}
              >
                {label}
              </Link>
            ))}
          </div>
          <div className="inline-flex items-center gap-1 rounded-xl border border-border bg-card p-1 text-sm">
            <Link href={href(period, prevRef)} className="rounded-lg p-1.5 hover:bg-muted" aria-label="Poprzedni okres">
              <ChevronLeft className="h-4 w-4" />
            </Link>
            <span className="min-w-[9.5rem] text-center font-semibold">{periodLabel(period, ref)}</span>
            {isFuture ? (
              <span className="p-1.5 opacity-30" aria-hidden>
                <ChevronRight className="h-4 w-4" />
              </span>
            ) : (
              <Link href={href(period, nextRef)} className="rounded-lg p-1.5 hover:bg-muted" aria-label="Następny okres">
                <ChevronRight className="h-4 w-4" />
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* KPI */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi icon={<Coins className="h-4 w-4 text-emerald-500" />} label="Przychód" value={formatPrice(now.revenue)} change={pctChange(now.revenue, prev.revenue)} prevName={prevName} highlight />
        <Kpi icon={<ShoppingBag className="h-4 w-4 text-primary" />} label="Zamówienia" value={String(now.orders)} change={pctChange(now.orders, prev.orders)} prevName={prevName} />
        <Kpi icon={<Package className="h-4 w-4 text-amber-500" />} label="Sprzedane sztuki" value={String(now.units)} change={pctChange(now.units, prev.units)} prevName={prevName} />
        <Kpi icon={<Receipt className="h-4 w-4 text-indigo-500" />} label="Średni koszyk" value={formatPrice(now.avgBasket)} change={pctChange(now.avgBasket, prev.avgBasket)} prevName={prevName} />
      </div>

      {/* Wykres przychodu */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">
            Przychód {period === "dzien" ? "wg godzin" : period === "miesiac" ? "wg dni" : "wg miesięcy"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Bars3D labels={buckets} tooltipLabels={bucketTips} series={[{ name: "Przychód", values: series }]} kind="money" />
        </CardContent>
      </Card>

      {now.orders === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Brak opłaconych zamówień w tym okresie.
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-2 [&>*]:min-w-0">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Udział kategorii w przychodzie</CardTitle>
              </CardHeader>
              <CardContent>
                <Pie3D items={byCategory.top(50).map((r) => ({ label: r.label, value: r.revenue }))} kind="money" />
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Najpopularniejsze kolory (sztuki)</CardTitle>
              </CardHeader>
              <CardContent>
                <Pie3D items={byColor.top(50, "qty").map((r) => ({ label: r.label, value: r.qty }))} kind="units" />
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2 [&>*]:min-w-0">
            <RankCard title="Najlepiej sprzedające się produkty" rows={byProduct.top(10)} />
            <RankCard title="Kategorie" rows={byCategory.top(10)} note="Każdy produkt liczony raz — w swojej głównej kategorii." />
            <RankCard title="Kolory kubków" rows={byColor.top(10, "qty")} by="qty" />
            <RankCard title="Pojemność" rows={byCapacity.top(10, "qty")} by="qty" />
            <RankCard title="Miasta" rows={byCity.top(10, "qty")} by="qty" unit="zam." />
            <RankCard
              title="Kody rabatowe"
              rows={byCode.top(10, "qty")}
              by="qty"
              unit="zam."
              moneyLabel="rabatu"
              empty={`Żadne zamówienie nie użyło kodu. Łączny rabat: ${formatPrice(now.discount)}.`}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2 [&>*]:min-w-0">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Dni tygodnia (liczba zamówień)</CardTitle>
              </CardHeader>
              <CardContent>
                <Bars3D
                  labels={WEEKDAYS_PL}
                  tooltipLabels={["Poniedziałek", "Wtorek", "Środa", "Czwartek", "Piątek", "Sobota", "Niedziela"]}
                  series={[{ name: "Zamówienia", values: weekday, color: SERIES_COLORS[2] }]}
                  kind="orders"
                  height={220}
                />
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Godziny zakupów (liczba zamówień)</CardTitle>
              </CardHeader>
              <CardContent>
                <Bars3D
                  labels={hours.map((_, i) => `${i}`)}
                  tooltipLabels={hours.map((_, i) => `${i}:00–${i}:59`)}
                  series={[{ name: "Zamówienia", values: hours, color: SERIES_COLORS[1] }]}
                  kind="orders"
                  height={220}
                />
              </CardContent>
            </Card>
          </div>
        </>
      )}

      {/* Porównanie lat — zawsze widoczne */}
      <Card>
        <CardHeader className="flex flex-col gap-2 pb-2 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="text-base">Porównanie lat — przychód miesiąc po miesiącu</CardTitle>
          <span className="text-xs text-muted-foreground">
            {years[0]}–{years[2]}
          </span>
        </CardHeader>
        <CardContent className="space-y-4">
          <Bars3D labels={MONTHS_SHORT} tooltipLabels={MONTHS_PL} series={yearSeries} kind="money" height={300} />
          <div className="grid gap-2 sm:grid-cols-3">
            {years.map((y, i) => {
              const ch = i > 0 ? pctChange(yearTotals[i], yearTotals[i - 1]) : null;
              return (
                <div key={y} className="rounded-xl border border-border p-3">
                  <Legend items={[{ name: String(y), color: SERIES_COLORS[i] }]} />
                  <p className="mt-1 text-lg font-bold">{formatPrice(yearTotals[i])}</p>
                  {ch != null && (
                    <p className={`text-xs font-semibold ${ch >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                      {ch > 0 ? "+" : ""}
                      {ch}% vs {years[i - 1]}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}


// ─── Komponenty ─────────────────────────────────────────────────────────────

function Kpi({
  icon,
  label,
  value,
  change,
  prevName,
  highlight,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  change: number | null;
  prevName: string;
  highlight?: boolean;
}) {
  return (
    <Card className={highlight ? "border-emerald-500/30 bg-emerald-500/5" : undefined}>
      <CardHeader className="pb-1">
        <CardTitle className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {icon}
          {label}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className="break-words text-2xl font-bold sm:text-3xl">{value}</p>
        <p className="mt-1 text-xs text-muted-foreground">
          {change == null ? (
            <>brak danych za {prevName}</>
          ) : (
            <span className={`inline-flex items-center gap-0.5 font-semibold ${change >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
              {change >= 0 ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
              {change > 0 ? "+" : ""}
              {change}%
              <span className="ml-1 font-normal text-muted-foreground">vs {prevName}</span>
            </span>
          )}
        </p>
      </CardContent>
    </Card>
  );
}

function RankCard({
  title,
  rows,
  by = "revenue",
  unit = "szt.",
  moneyLabel,
  note,
  empty = "Brak danych w tym okresie.",
}: {
  title: string;
  rows: Ranked[];
  by?: "revenue" | "qty";
  unit?: string;
  moneyLabel?: string;
  note?: string;
  empty?: string;
}) {
  const max = Math.max(...rows.map((r) => r[by]), 0);
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">{title}</CardTitle>
        {note && <p className="text-xs text-muted-foreground">{note}</p>}
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">{empty}</p>
        ) : (
          <ol className="space-y-2.5">
            {rows.map((r, i) => (
              <li key={r.key} className="text-sm">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 truncate">
                    <span className="mr-1.5 text-xs text-muted-foreground">{i + 1}.</span>
                    {r.label}
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    <span className="font-semibold text-foreground">
                      {r.qty} {unit}
                    </span>
                    {r.revenue > 0 && (
                      <>
                        {" · "}
                        {formatPrice(Math.round(r.revenue))}
                        {moneyLabel ? ` ${moneyLabel}` : ""}
                      </>
                    )}
                  </span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-primary/70" style={{ width: `${max ? (r[by] / max) * 100 : 0}%` }} />
                </div>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}
