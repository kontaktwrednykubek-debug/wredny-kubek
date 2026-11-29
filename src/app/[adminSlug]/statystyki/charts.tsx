/**
 * Wykresy statystyk w SVG (bez biblioteki) — słupki z efektem 3D,
 * porównanie lat i wykres kołowy 3D. Renderowane po stronie serwera;
 * wartość słupka/wycinka pokazuje się po najechaniu (dymek).
 */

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

const DEPTH = 7; // głębokość efektu 3D (px w układzie viewBox)

/** Jeden słupek 3D: przód + jaśniejsza góra + ciemniejszy bok. */
function Bar3D({
  x,
  w,
  h,
  base,
  color,
  title,
}: {
  x: number;
  w: number;
  h: number;
  base: number;
  color: string;
  title: string;
}) {
  const d = Math.min(DEPTH, w * 0.45);
  const y = base - h;
  return (
    <g className="transition-opacity hover:opacity-80">
      <title>{title}</title>
      {/* bok */}
      <polygon points={`${x + w},${y} ${x + w + d},${y - d} ${x + w + d},${base - d} ${x + w},${base}`} fill={color} />
      <polygon points={`${x + w},${y} ${x + w + d},${y - d} ${x + w + d},${base - d} ${x + w},${base}`} fill="black" opacity={0.28} />
      {/* przód */}
      <rect x={x} y={y} width={w} height={h} fill={color} />
      <rect x={x} y={y} width={w * 0.35} height={h} fill="white" opacity={0.08} />
      {/* góra */}
      <polygon points={`${x},${y} ${x + d},${y - d} ${x + w + d},${y - d} ${x + w},${y}`} fill={color} />
      <polygon points={`${x},${y} ${x + d},${y - d} ${x + w + d},${y - d} ${x + w},${y}`} fill="white" opacity={0.35} />
    </g>
  );
}

/** „Ładna” górna granica osi (1, 2, 2.5, 5 × 10^n). */
function niceMax(v: number): number {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}

type Series = { name: string; values: number[]; color?: string };

/**
 * Słupki 3D — jedna seria (np. przychód wg dni) albo kilka obok siebie
 * (np. ten sam miesiąc w różnych latach).
 */
export function Bars3D({
  labels,
  series,
  format,
  axisFormat = format,
  height = 280,
}: {
  labels: string[];
  series: Series[];
  format: (n: number) => string;
  axisFormat?: (n: number) => string;
  height?: number;
}) {
  const W = 900;
  const padL = 64;
  const padR = 18;
  const padT = 18;
  const padB = 30;
  const plotW = W - padL - padR;
  const plotH = height - padT - padB;
  const base = padT + plotH;
  const all = series.flatMap((s) => s.values);
  const top = niceMax(Math.max(0, ...all));
  const slot = plotW / labels.length;
  const groupW = slot * (series.length > 1 ? 0.78 : 0.62);
  const barW = groupW / series.length;
  const every = labels.length > 24 ? 5 : labels.length > 12 ? 2 : 1;
  const ticks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div className="space-y-2">
      <div className="-mx-2 overflow-x-auto px-2">
        <svg viewBox={`0 0 ${W} ${height}`} className="h-auto w-full min-w-[560px]" role="img">
          {/* podłoga 3D */}
          <polygon
            points={`${padL},${base} ${padL + DEPTH},${base - DEPTH} ${W - padR + DEPTH},${base - DEPTH} ${W - padR},${base}`}
            className="fill-muted"
          />
          {/* siatka + oś Y */}
          {ticks.map((t) => {
            const y = base - t * plotH;
            return (
              <g key={t}>
                <line x1={padL + DEPTH} x2={W - padR + DEPTH} y1={y - DEPTH} y2={y - DEPTH} className="stroke-border" strokeDasharray={t === 0 ? undefined : "3 4"} />
                <text x={padL - 8} y={y + 4} textAnchor="end" className="fill-muted-foreground text-[11px]">
                  {axisFormat(top * t)}
                </text>
              </g>
            );
          })}
          {/* słupki */}
          {labels.map((label, i) =>
            series.map((s, si) => {
              const v = s.values[i] ?? 0;
              const h = top > 0 ? (v / top) * plotH : 0;
              const x = padL + i * slot + (slot - groupW) / 2 + si * barW;
              const color = s.color ?? SERIES_COLORS[si % SERIES_COLORS.length];
              const title = `${series.length > 1 ? `${s.name} · ` : ""}${label}: ${format(v)}`;
              return v > 0 ? (
                <Bar3D key={`${i}-${si}`} x={x} w={Math.max(2, barW - (series.length > 1 ? 2 : 0))} h={Math.max(2, h)} base={base} color={color} title={title} />
              ) : (
                <rect key={`${i}-${si}`} x={x} y={base - 1.5} width={Math.max(2, barW - 2)} height={1.5} className="fill-border">
                  <title>{title}</title>
                </rect>
              );
            }),
          )}
          {/* oś X */}
          {labels.map((label, i) =>
            i % every === 0 || i === labels.length - 1 ? (
              <text key={i} x={padL + i * slot + slot / 2} y={height - 8} textAnchor="middle" className="fill-muted-foreground text-[11px]">
                {label}
              </text>
            ) : null,
          )}
        </svg>
      </div>
      {series.length > 1 && <Legend items={series.map((s, i) => ({ name: s.name, color: s.color ?? SERIES_COLORS[i % SERIES_COLORS.length] }))} />}
    </div>
  );
}

export function Legend({ items }: { items: { name: string; color: string; extra?: string }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
      {items.map((it) => (
        <li key={it.name} className="flex items-center gap-1.5">
          <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: it.color }} />
          <span className="font-medium">{it.name}</span>
          {it.extra && <span className="text-muted-foreground">{it.extra}</span>}
        </li>
      ))}
    </ul>
  );
}

/** Wykres kołowy 3D (pochylony „tort”) z legendą i procentami. */
export function Pie3D({
  items,
  format,
  max = 7,
}: {
  items: { label: string; value: number }[];
  format: (n: number) => string;
  max?: number;
}) {
  const sorted = [...items].filter((i) => i.value > 0).sort((a, b) => b.value - a.value);
  // Najmniejsze łączymy w „Pozostałe”, żeby koło było czytelne.
  const head = sorted.slice(0, max);
  const rest = sorted.slice(max).reduce((s, i) => s + i.value, 0);
  const slices = rest > 0 ? [...head, { label: "Pozostałe", value: rest }] : head;
  const total = slices.reduce((s, i) => s + i.value, 0);
  if (total === 0) return <p className="text-sm text-muted-foreground">Brak danych w tym okresie.</p>;

  const cx = 160;
  const cy = 95;
  const rx = 140;
  const ry = 72;
  const depth = 22;
  const pt = (a: number, dy = 0) => [cx + rx * Math.cos(a), cy + dy + ry * Math.sin(a)] as const;
  const colorOf = (i: number) =>
    slices[i].label === "Pozostałe" ? SERIES_COLORS[7] : SERIES_COLORS[i % (SERIES_COLORS.length - 1)];

  let acc = -Math.PI / 2;
  const arcs = slices.map((s, i) => {
    const a0 = acc;
    const a1 = acc + (s.value / total) * Math.PI * 2;
    acc = a1;
    return { ...s, a0, a1, color: colorOf(i), pct: Math.round((s.value / total) * 1000) / 10 };
  });

  const wedge = (a0: number, a1: number, dy = 0) => {
    if (a1 - a0 >= Math.PI * 2 - 1e-6) {
      return `M ${cx - rx},${cy + dy} a ${rx},${ry} 0 1,0 ${rx * 2},0 a ${rx},${ry} 0 1,0 ${-rx * 2},0 Z`;
    }
    const [x0, y0] = pt(a0, dy);
    const [x1, y1] = pt(a1, dy);
    const large = a1 - a0 > Math.PI ? 1 : 0;
    return `M ${cx},${cy + dy} L ${x0},${y0} A ${rx},${ry} 0 ${large},1 ${x1},${y1} Z`;
  };
  // Ścianka boczna widoczna tylko z przodu (kąty 0…π).
  const wall = (a0: number, a1: number) => {
    const s = Math.max(a0, 0);
    const e = Math.min(a1, Math.PI);
    if (e <= s) return null;
    const [x0, y0] = pt(s);
    const [x1, y1] = pt(e);
    return `M ${x0},${y0} A ${rx},${ry} 0 0,1 ${x1},${y1} L ${x1},${y1 + depth} A ${rx},${ry} 0 0,0 ${x0},${y0 + depth} Z`;
  };
  // Kąty normalizujemy do 0…2π, żeby ścianki z przodu się znalazły.
  const norm = arcs.flatMap((a) => {
    const two = Math.PI * 2;
    let s = ((a.a0 % two) + two) % two;
    let e = s + (a.a1 - a.a0);
    const parts: { s: number; e: number; color: string }[] = [];
    while (e > 0 && s < two * 2) {
      parts.push({ s, e: Math.min(e, two), color: a.color });
      if (e <= two) break;
      s = 0;
      e -= two;
    }
    return parts;
  });

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center">
      <svg viewBox="0 0 320 210" className="h-auto w-full max-w-[320px] shrink-0" role="img">
        {/* cień */}
        <ellipse cx={cx} cy={cy + depth + 10} rx={rx * 0.92} ry={ry * 0.5} fill="black" opacity={0.08} />
        {/* ścianki */}
        {norm.map((p, i) => {
          const d = wall(p.s, p.e);
          return d ? (
            <g key={i}>
              <path d={d} fill={p.color} />
              <path d={d} fill="black" opacity={0.3} />
            </g>
          ) : null;
        })}
        {/* wierzch */}
        {arcs.map((a) => (
          <path key={a.label} d={wedge(a.a0, a.a1)} fill={a.color} stroke="hsl(var(--card))" strokeWidth={1.5} className="transition-opacity hover:opacity-85">
            <title>{`${a.label}: ${format(a.value)} (${a.pct}%)`}</title>
          </path>
        ))}
        {/* procenty na większych wycinkach */}
        {arcs.map((a) => {
          if (a.pct < 7) return null;
          const mid = (a.a0 + a.a1) / 2;
          const [x, y] = [cx + rx * 0.62 * Math.cos(mid), cy + ry * 0.62 * Math.sin(mid)];
          return (
            <text key={`t-${a.label}`} x={x} y={y + 4} textAnchor="middle" className="pointer-events-none fill-white text-[12px] font-bold" style={{ paintOrder: "stroke", stroke: "rgba(0,0,0,.35)", strokeWidth: 2 }}>
              {Math.round(a.pct)}%
            </text>
          );
        })}
      </svg>
      <ul className="w-full space-y-1.5 text-sm">
        {arcs.map((a) => (
          <li key={a.label} className="flex items-center justify-between gap-3">
            <span className="flex min-w-0 items-center gap-2">
              <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: a.color }} />
              <span className="truncate">{a.label}</span>
            </span>
            <span className="shrink-0 text-xs text-muted-foreground">
              <span className="font-semibold text-foreground">{a.pct}%</span> · {format(a.value)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
