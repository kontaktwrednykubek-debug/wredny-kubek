"use client";

/**
 * Interaktywne wykresy statystyk w SVG (bez biblioteki):
 *  - słupki 3D (jedna lub kilka serii obok siebie),
 *  - wykres kołowy 3D.
 * Wykres mierzy swoją szerokość i rysuje w pikselach ekranu, więc napisy
 * mają zawsze ten sam, czytelny rozmiar — także na telefonie.
 * Najechanie myszką lub dotknięcie palcem pokazuje dymek z wartościami.
 */

import * as React from "react";
import { SERIES_COLORS, formatAxis, formatValue, type ValueKind } from "./chartTheme";

/** Szerokość kontenera na żywo (ResizeObserver). */
function useWidth<T extends HTMLElement>(fallback = 0) {
  const ref = React.useRef<T>(null);
  const [width, setWidth] = React.useState(fallback);
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

/** Górna granica osi: „ładna” liczba; dla liczników — podzielna przez 4 (całe kreski). */
function axisTop(v: number, kind: ValueKind): number {
  if (kind !== "money") return Math.max(4, Math.ceil(v / 4) * 4);
  if (v <= 0) return 10000;
  const p = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}

type Series = { name: string; values: number[]; color?: string };

/** Słupek 3D: przód + jaśniejsza góra + ciemniejszy bok. */
function Bar3D({ x, w, h, base, color, dim }: { x: number; w: number; h: number; base: number; color: string; dim: boolean }) {
  const d = Math.min(6, w * 0.4);
  const y = base - h;
  const side = `${x + w},${y} ${x + w + d},${y - d} ${x + w + d},${base - d} ${x + w},${base}`;
  const top = `${x},${y} ${x + d},${y - d} ${x + w + d},${y - d} ${x + w},${y}`;
  return (
    <g style={{ opacity: dim ? 0.45 : 1, transition: "opacity .15s" }}>
      <polygon points={side} fill={color} />
      <polygon points={side} fill="black" opacity={0.28} />
      <rect x={x} y={y} width={w} height={h} fill={color} />
      <rect x={x} y={y} width={w * 0.35} height={h} fill="white" opacity={0.1} />
      <polygon points={top} fill={color} />
      <polygon points={top} fill="white" opacity={0.35} />
    </g>
  );
}

export function Bars3D({
  labels,
  tooltipLabels,
  series,
  kind,
  height = 260,
}: {
  /** Krótkie podpisy osi X (np. „12”, „lis”). */
  labels: string[];
  /** Pełne nazwy do dymka (np. „12 listopada 2026”); domyślnie = labels. */
  tooltipLabels?: string[];
  series: Series[];
  kind: ValueKind;
  height?: number;
}) {
  const [ref, W] = useWidth<HTMLDivElement>();
  const [active, setActive] = React.useState<number | null>(null);

  const narrow = W < 480;
  const padL = narrow ? 44 : 56;
  const padR = 12;
  const padT = 14;
  const padB = 26;
  const plotW = Math.max(50, W - padL - padR);
  const plotH = height - padT - padB;
  const base = padT + plotH;
  const top = axisTop(Math.max(0, ...series.flatMap((s) => s.values)), kind);
  const n = labels.length;
  const slot = plotW / n;
  const groupW = slot * (series.length > 1 ? 0.8 : 0.64);
  const barW = groupW / series.length;
  // Podpisy osi X co tyle, żeby się nie nachodziły (~30 px na podpis).
  const maxLabels = Math.max(2, Math.floor(plotW / (narrow ? 30 : 36)));
  const every = Math.ceil(n / maxLabels);
  const colorOf = (s: Series, i: number) => s.color ?? SERIES_COLORS[i % SERIES_COLORS.length];

  function indexAt(clientX: number, svg: SVGSVGElement) {
    const x = clientX - svg.getBoundingClientRect().left - padL;
    const i = Math.floor(x / slot);
    return i >= 0 && i < n ? i : null;
  }

  const total = active != null ? series.reduce((s, x) => s + (x.values[active] ?? 0), 0) : 0;
  const tipX = active != null ? padL + active * slot + slot / 2 : 0;

  return (
    <div className="space-y-3">
      {/* SVG jest pozycjonowany absolutnie — nie rozpycha karty; rysujemy po pomiarze szerokości. */}
      <div ref={ref} className="relative w-full min-w-0 select-none" style={{ height }}>
        {W > 0 && (
        <svg
          width={W}
          height={height}
          className="absolute inset-0 block touch-pan-y"
          role="img"
          aria-label={`Wykres: ${series.map((s) => s.name).join(", ")}`}
          onPointerMove={(e) => e.pointerType === "mouse" && setActive(indexAt(e.clientX, e.currentTarget))}
          onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)}
          onPointerDown={(e) => {
            const i = indexAt(e.clientX, e.currentTarget);
            // Dotyk: drugie dotknięcie tego samego słupka chowa dymek.
            setActive((cur) => (e.pointerType !== "mouse" && cur === i ? null : i));
          }}
        >
          {/* podłoga 3D */}
          <polygon points={`${padL},${base} ${padL + 6},${base - 6} ${W - padR},${base - 6} ${W - padR - 6},${base}`} className="fill-muted" />
          {/* siatka + oś Y */}
          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const y = base - t * plotH;
            return (
              <g key={t}>
                <line x1={padL} x2={W - padR} y1={y} y2={y} className="stroke-border" strokeDasharray={t === 0 ? undefined : "3 4"} />
                <text x={padL - 6} y={y + 4} textAnchor="end" className="fill-muted-foreground" fontSize={11}>
                  {formatAxis(kind, top * t)}
                </text>
              </g>
            );
          })}
          {/* podświetlenie wybranej kolumny */}
          {active != null && <rect x={padL + active * slot} y={padT} width={slot} height={plotH} className="fill-primary/10" rx={4} />}
          {/* słupki */}
          {labels.map((_, i) =>
            series.map((s, si) => {
              const v = s.values[i] ?? 0;
              const x = padL + i * slot + (slot - groupW) / 2 + si * barW;
              const w = Math.max(2, barW - (series.length > 1 ? 1.5 : 0));
              const dim = active != null && active !== i;
              return v > 0 ? (
                <Bar3D key={`${i}-${si}`} x={x} w={w} h={Math.max(2, (v / top) * plotH)} base={base} color={colorOf(s, si)} dim={dim} />
              ) : (
                <rect key={`${i}-${si}`} x={x} y={base - 1.5} width={w} height={1.5} className="fill-border" />
              );
            }),
          )}
          {/* oś X */}
          {labels.map((label, i) =>
            i % every === 0 ? (
              <text
                key={i}
                x={padL + i * slot + slot / 2}
                y={height - 7}
                textAnchor="middle"
                fontSize={11}
                className={active === i ? "fill-foreground font-semibold" : "fill-muted-foreground"}
              >
                {label}
              </text>
            ) : null,
          )}
        </svg>
        )}

        {/* Dymek z wartościami */}
        {active != null && (
          <div
            className="pointer-events-none absolute top-0 z-10 min-w-[9rem] rounded-xl border border-border bg-popover px-3 py-2 text-sm text-popover-foreground shadow-lg"
            style={{
              left: Math.min(Math.max(tipX, 80), W - 80),
              transform: "translateX(-50%)",
            }}
          >
            <p className="mb-1 font-semibold">{(tooltipLabels ?? labels)[active]}</p>
            {series.map((s, si) => (
              <p key={s.name} className="flex items-center justify-between gap-3 tabular-nums">
                <span className="flex items-center gap-1.5 text-muted-foreground">
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ background: colorOf(s, si) }} />
                  {s.name}
                </span>
                <span className="font-semibold">{formatValue(kind, s.values[active] ?? 0)}</span>
              </p>
            ))}
            {series.length > 1 && total === 0 && <p className="text-xs text-muted-foreground">brak sprzedaży</p>}
          </div>
        )}
      </div>

      {series.length > 1 && <Legend items={series.map((s, i) => ({ name: s.name, color: colorOf(s, i) }))} />}
      <p className="text-xs text-muted-foreground">
        Najedź lub dotknij słupka, żeby zobaczyć wartość.
      </p>
    </div>
  );
}

export function Legend({ items }: { items: { name: string; color: string }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm">
      {items.map((it) => (
        <li key={it.name} className="flex items-center gap-1.5">
          <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: it.color }} />
          <span className="font-medium">{it.name}</span>
        </li>
      ))}
    </ul>
  );
}

/** Wykres kołowy 3D z legendą pod spodem. Dotknięcie wycinka lub wiersza legendy go wyróżnia. */
export function Pie3D({
  items,
  kind,
  max = 7,
}: {
  items: { label: string; value: number }[];
  kind: ValueKind;
  max?: number;
}) {
  const [active, setActive] = React.useState<number | null>(null);
  const sorted = [...items].filter((i) => i.value > 0).sort((a, b) => b.value - a.value);
  // Najmniejsze łączymy w „Pozostałe”, żeby koło było czytelne.
  const head = sorted.slice(0, max);
  const restItems = sorted.slice(max);
  const rest = restItems.reduce((s, i) => s + i.value, 0);
  const slices = rest > 0 ? [...head, { label: `Pozostałe (${restItems.length})`, value: rest }] : head;
  const total = slices.reduce((s, i) => s + i.value, 0);
  if (total === 0) return <p className="text-sm text-muted-foreground">Brak danych w tym okresie.</p>;

  const cx = 170;
  const cy = 92;
  const rx = 150;
  const ry = 76;
  const depth = 22;
  const TWO = Math.PI * 2;
  const pt = (a: number) => [cx + rx * Math.cos(a), cy + ry * Math.sin(a)] as const;

  let acc = -Math.PI / 2;
  const arcs = slices.map((s, i) => {
    const a0 = acc;
    const a1 = acc + (s.value / total) * TWO;
    acc = a1;
    const isRest = rest > 0 && i === slices.length - 1;
    return {
      ...s,
      a0,
      a1,
      color: isRest ? SERIES_COLORS[7] : SERIES_COLORS[i % 7],
      pct: Math.round((s.value / total) * 1000) / 10,
    };
  });

  const wedge = (a0: number, a1: number) => {
    if (a1 - a0 >= TWO - 1e-6) {
      return `M ${cx - rx},${cy} a ${rx},${ry} 0 1,0 ${rx * 2},0 a ${rx},${ry} 0 1,0 ${-rx * 2},0 Z`;
    }
    const [x0, y0] = pt(a0);
    const [x1, y1] = pt(a1);
    return `M ${cx},${cy} L ${x0},${y0} A ${rx},${ry} 0 ${a1 - a0 > Math.PI ? 1 : 0},1 ${x1},${y1} Z`;
  };
  // Ścianka boczna — widoczna tylko z przodu (kąty 0…π).
  const wall = (s: number, e: number) => {
    const a = Math.max(s, 0);
    const b = Math.min(e, Math.PI);
    if (b <= a) return null;
    const [x0, y0] = pt(a);
    const [x1, y1] = pt(b);
    return `M ${x0},${y0} A ${rx},${ry} 0 0,1 ${x1},${y1} L ${x1},${y1 + depth} A ${rx},${ry} 0 0,0 ${x0},${y0 + depth} Z`;
  };
  const walls = arcs.flatMap((a, idx) => {
    let s = ((a.a0 % TWO) + TWO) % TWO;
    let e = s + (a.a1 - a.a0);
    const parts: { d: string; idx: number }[] = [];
    for (let k = 0; k < 2; k++) {
      const d = wall(s, Math.min(e, TWO));
      if (d) parts.push({ d, idx });
      if (e <= TWO) break;
      s = 0;
      e -= TWO;
    }
    return parts;
  });
  // Wyróżniony wycinek „wysuwa się” od środka.
  const offset = (idx: number) => {
    if (idx !== active || arcs.length < 2) return undefined;
    const mid = (arcs[idx].a0 + arcs[idx].a1) / 2;
    return `translate(${Math.cos(mid) * 12} ${Math.sin(mid) * 7})`;
  };
  const toggle = (i: number) => setActive((cur) => (cur === i ? null : i));
  const sel = active != null ? arcs[active] : null;

  return (
    <div className="space-y-4">
      <svg viewBox="0 0 340 200" className="mx-auto block h-auto w-full max-w-[360px] overflow-visible" role="img" onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)}>
        <ellipse cx={cx} cy={cy + depth + 10} rx={rx * 0.92} ry={ry * 0.5} fill="black" opacity={0.08} />
        {walls.map((w, i) => (
          <g key={i} transform={offset(w.idx)}>
            <path d={w.d} fill={arcs[w.idx].color} />
            <path d={w.d} fill="black" opacity={0.3} />
          </g>
        ))}
        {arcs.map((a, i) => (
          <path
            key={a.label}
            d={wedge(a.a0, a.a1)}
            transform={offset(i)}
            fill={a.color}
            stroke="hsl(var(--card))"
            strokeWidth={1.5}
            className="cursor-pointer"
            style={{ opacity: active != null && active !== i ? 0.55 : 1, transition: "opacity .15s" }}
            onPointerEnter={(e) => e.pointerType === "mouse" && setActive(i)}
            onPointerDown={(e) => e.pointerType !== "mouse" && toggle(i)}
          />
        ))}
        {arcs.map((a, i) => {
          if (a.pct < 6) return null;
          const mid = (a.a0 + a.a1) / 2;
          return (
            <text
              key={`t-${a.label}`}
              x={cx + rx * 0.62 * Math.cos(mid)}
              y={cy + ry * 0.62 * Math.sin(mid) + 5}
              transform={offset(i)}
              textAnchor="middle"
              fontSize={14}
              fontWeight={700}
              className="pointer-events-none fill-white"
              style={{ paintOrder: "stroke", stroke: "rgba(0,0,0,.35)", strokeWidth: 2.5 }}
            >
              {Math.round(a.pct)}%
            </text>
          );
        })}
      </svg>

      {/* Wybrany wycinek (albo suma) */}
      <div className="rounded-xl bg-muted/50 px-3 py-2 text-center text-sm">
        {sel ? (
          <>
            <span className="font-semibold">{sel.label}</span>
            <span className="text-muted-foreground"> · </span>
            <span className="font-semibold tabular-nums">{formatValue(kind, sel.value)}</span>
            <span className="text-muted-foreground"> ({sel.pct}%)</span>
          </>
        ) : (
          <span className="text-muted-foreground">
            Razem: <span className="font-semibold text-foreground">{formatValue(kind, total)}</span> — dotknij wycinka
          </span>
        )}
      </div>

      <ul className="space-y-0.5 text-sm">
        {arcs.map((a, i) => (
          <li key={a.label}>
            <button
              type="button"
              onClick={() => toggle(i)}
              onMouseEnter={() => setActive(i)}
              onMouseLeave={() => setActive(null)}
              className={`flex w-full items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-left transition ${active === i ? "bg-muted" : "hover:bg-muted/60"}`}
            >
              <span className="flex min-w-0 items-center gap-2">
                <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: a.color }} />
                <span className="break-words">{a.label}</span>
              </span>
              <span className="shrink-0 tabular-nums text-muted-foreground">
                <span className="font-semibold text-foreground">{a.pct}%</span> · {formatValue(kind, a.value)}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
