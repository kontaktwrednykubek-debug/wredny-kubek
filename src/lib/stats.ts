/**
 * Logika statystyk sprzedaży (panel → Statystyki).
 * Wszystkie daty liczone w czasie polskim (Europe/Warsaw), niezależnie
 * od strefy serwera.
 */

export type Period = "dzien" | "miesiac" | "rok";

export const TZ = "Europe/Warsaw";
export const PAID_STATUSES = ["PAID", "IN_PRODUCTION", "SHIPPED", "DELIVERED"];

export const MONTHS_PL = [
  "Styczeń", "Luty", "Marzec", "Kwiecień", "Maj", "Czerwiec",
  "Lipiec", "Sierpień", "Wrzesień", "Październik", "Listopad", "Grudzień",
];
export const MONTHS_SHORT = ["sty", "lut", "mar", "kwi", "maj", "cze", "lip", "sie", "wrz", "paź", "lis", "gru"];
export const WEEKDAYS_PL = ["Pon", "Wt", "Śr", "Czw", "Pt", "Sob", "Nd"];

const partsFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  hourCycle: "h23",
  weekday: "short",
});
const WD: Record<string, number> = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };

/** Rok/miesiąc/dzień/godzina/dzień tygodnia (0 = pon) w czasie polskim. */
export function warsaw(date: Date) {
  const p: Record<string, string> = {};
  for (const x of partsFmt.formatToParts(date)) p[x.type] = x.value;
  return {
    y: Number(p.year),
    m: Number(p.month), // 1–12
    d: Number(p.day),
    h: Number(p.hour),
    wd: WD[p.weekday] ?? 0,
  };
}

const pad = (n: number) => String(n).padStart(2, "0");
export const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

/** Okres: rok, miesiąc (1–12), dzień — część zależy od rodzaju okresu. */
export type Ref = { y: number; m: number; d: number };

export function parsePeriod(okres?: string, d?: string): { period: Period; ref: Ref } {
  const period: Period = okres === "dzien" || okres === "rok" ? okres : "miesiac";
  const today = warsaw(new Date());
  const m = d?.match(/^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/);
  const ref: Ref = m
    ? {
        y: Number(m[1]),
        m: Math.min(12, Math.max(1, Number(m[2] ?? today.m))),
        d: Number(m[3] ?? 1),
      }
    : { y: today.y, m: today.m, d: today.d };
  ref.d = Math.min(Math.max(1, ref.d), daysInMonth(ref.y, ref.m));
  return { period, ref };
}

export function refKey(period: Period, r: Ref): string {
  if (period === "rok") return String(r.y);
  if (period === "miesiac") return `${r.y}-${pad(r.m)}`;
  return `${r.y}-${pad(r.m)}-${pad(r.d)}`;
}

/** Przesuwa okres o `delta` (−1 = poprzedni, +1 = następny). */
export function shift(period: Period, r: Ref, delta: number): Ref {
  if (period === "rok") return { ...r, y: r.y + delta };
  if (period === "miesiac") {
    const idx = r.y * 12 + (r.m - 1) + delta;
    const y = Math.floor(idx / 12);
    const m = (idx % 12) + 1;
    return { y, m, d: Math.min(r.d, daysInMonth(y, m)) };
  }
  const t = new Date(Date.UTC(r.y, r.m - 1, r.d + delta));
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
}

export function periodLabel(period: Period, r: Ref): string {
  if (period === "rok") return `Rok ${r.y}`;
  if (period === "miesiac") return `${MONTHS_PL[r.m - 1]} ${r.y}`;
  return `${r.d} ${MONTHS_SHORT[r.m - 1]} ${r.y}`;
}

/** Czy data (w czasie polskim) należy do okresu. */
export function inPeriod(period: Period, r: Ref, w: ReturnType<typeof warsaw>): boolean {
  if (w.y !== r.y) return false;
  if (period === "rok") return true;
  if (w.m !== r.m) return false;
  return period === "miesiac" || w.d === r.d;
}

/** Zakres UTC do zapytania (z zapasem 1 dnia na różnicę stref). */
export function queryRange(period: Period, r: Ref): { from: string; to: string } {
  let start: number;
  let end: number;
  if (period === "rok") {
    start = Date.UTC(r.y, 0, 1);
    end = Date.UTC(r.y + 1, 0, 1);
  } else if (period === "miesiac") {
    start = Date.UTC(r.y, r.m - 1, 1);
    end = Date.UTC(r.y, r.m, 1);
  } else {
    start = Date.UTC(r.y, r.m - 1, r.d);
    end = Date.UTC(r.y, r.m - 1, r.d + 1);
  }
  const DAY = 86_400_000;
  return { from: new Date(start - DAY).toISOString(), to: new Date(end + DAY).toISOString() };
}

/** Słupki wykresu: godziny dnia / dni miesiąca / miesiące roku. */
export function bucketsFor(period: Period, r: Ref): string[] {
  if (period === "dzien") return Array.from({ length: 24 }, (_, i) => `${i}`);
  if (period === "miesiac") return Array.from({ length: daysInMonth(r.y, r.m) }, (_, i) => `${i + 1}`);
  return MONTHS_SHORT;
}
export function bucketIndex(period: Period, w: ReturnType<typeof warsaw>): number {
  if (period === "dzien") return w.h;
  if (period === "miesiac") return w.d - 1;
  return w.m - 1;
}

/** Pojemność w ml z nazwy koloru („biały 330 ml” → „330 ml”). */
export function capacityOf(name: string | null | undefined): string | null {
  const m = name?.match(/(\d{2,4})\s*ml/i);
  return m ? `${m[1]} ml` : null;
}

/** „  kraków ” → „Kraków” — żeby to samo miasto nie liczyło się dwa razy. */
export function normalizeCity(city: unknown): string | null {
  if (typeof city !== "string") return null;
  const c = city.trim().replace(/\s+/g, " ").toLocaleLowerCase("pl-PL");
  if (!c) return null;
  return c.replace(/(^|[\s-])(\p{L})/gu, (_, sep: string, ch: string) => sep + ch.toLocaleUpperCase("pl-PL"));
}

/** Zmiana procentowa; null gdy brak bazy do porównania. */
export function pctChange(now: number, prev: number): number | null {
  if (prev === 0) return null;
  return Math.round(((now - prev) / prev) * 100);
}

export type Ranked = { key: string; label: string; qty: number; revenue: number };

/** Sumuje sztuki i przychód pod kluczem i zwraca ranking malejąco po przychodzie. */
export class Tally {
  private map = new Map<string, Ranked>();
  add(key: string, label: string, qty: number, revenue: number) {
    const cur = this.map.get(key) ?? { key, label, qty: 0, revenue: 0 };
    cur.qty += qty;
    cur.revenue += revenue;
    this.map.set(key, cur);
  }
  top(n = 10, by: "revenue" | "qty" = "revenue"): Ranked[] {
    return [...this.map.values()].sort((a, b) => b[by] - a[by] || b.qty - a.qty).slice(0, n);
  }
  get size() {
    return this.map.size;
  }
}
