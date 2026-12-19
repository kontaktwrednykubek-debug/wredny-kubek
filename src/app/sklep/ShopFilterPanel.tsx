"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, ChevronDown, X } from "lucide-react";
import { formatPrice } from "@/lib/utils";
import { DualRange, type Category } from "./ShopFilters";
import { SHOP_SORTS, type FilterIndexItem, type ShopSortKey } from "./shopSort";

export type ShopFilterData = {
  categories: Category[];
  globalMinGr: number;
  globalMaxGr: number;
  selectedCategory: string | null;
  selectedMinGr: number;
  selectedMaxGr: number;
  sort: ShopSortKey;
  promo: boolean;
  /** Produkty po wyszukiwarce i stanie — do licznika „Filtruj (N)”. */
  index: FilterIndexItem[];
};

/** Liczba aktywnych filtrów (do kropki na przycisku). */
export function activeFilterCount(d: ShopFilterData): number {
  return (
    (d.sort !== "polecane" ? 1 : 0) +
    (d.promo ? 1 : 0) +
    (d.selectedCategory ? 1 : 0) +
    (d.selectedMinGr > d.globalMinGr || d.selectedMaxGr < d.globalMaxGr ? 1 : 0)
  );
}

function plural(n: number) {
  if (n === 1) return "produkt";
  const d = n % 10;
  const t = n % 100;
  return d >= 2 && d <= 4 && (t < 12 || t > 14) ? "produkty" : "produktów";
}

/**
 * Wysuwany panel sortowania i filtrów (telefon: pełny ekran, komputer: z prawej).
 * Wybory trzymamy lokalnie i zapisujemy do adresu dopiero po „Filtruj”.
 */
export function ShopFilterPanel({
  data,
  open,
  onClose,
}: {
  data: ShopFilterData;
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const { globalMinGr, globalMaxGr, categories } = data;
  const clamp = (v: number) => Math.min(Math.max(v, globalMinGr), globalMaxGr);

  const [sort, setSort] = React.useState<ShopSortKey>(data.sort);
  const [promo, setPromo] = React.useState(data.promo);
  const [category, setCategory] = React.useState<string | null>(data.selectedCategory);
  const [minGr, setMinGr] = React.useState(clamp(data.selectedMinGr));
  const [maxGr, setMaxGr] = React.useState(clamp(data.selectedMaxGr));
  const [mounted, setMounted] = React.useState(false);
  const closeRef = React.useRef<HTMLButtonElement>(null);

  React.useEffect(() => setMounted(true), []);

  // Każde otwarcie zaczyna od stanu z adresu (porzucone zmiany znikają).
  React.useEffect(() => {
    if (!open) return;
    setSort(data.sort);
    setPromo(data.promo);
    setCategory(data.selectedCategory);
    setMinGr(clamp(data.selectedMinGr));
    setMaxGr(clamp(data.selectedMaxGr));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Blokada przewijania strony pod panelem + Escape zamyka.
  React.useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    requestAnimationFrame(() => closeRef.current?.focus());
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  const parents = categories.filter((c) => c.parent_id === null);

  // Kategoria rodzica obejmuje też dzieci (jak filtr po stronie serwera).
  const catSlugs = React.useMemo(() => {
    if (!category) return null;
    const cat = categories.find((c) => c.slug === category);
    const set = new Set<string>([category]);
    if (cat) categories.filter((c) => c.parent_id === cat.id).forEach((c) => set.add(c.slug));
    return set;
  }, [category, categories]);

  const count = React.useMemo(
    () =>
      data.index.filter(
        (it) =>
          it.p >= minGr &&
          it.p <= maxGr &&
          (!promo || it.s) &&
          (!catSlugs || it.c.some((c) => catSlugs.has(c))),
      ).length,
    [data.index, minGr, maxGr, promo, catSlugs],
  );

  const priceActive = minGr > globalMinGr || maxGr < globalMaxGr;
  const dirty = sort !== "polecane" || promo || category !== null || priceActive;

  function apply() {
    const next = new URLSearchParams(params.toString());
    next.delete("category");
    if (sort === "polecane") next.delete("sort");
    else next.set("sort", sort);
    if (promo) next.set("promo", "1");
    else next.delete("promo");
    if (priceActive) {
      next.set("minPrice", String(minGr));
      next.set("maxPrice", String(maxGr));
    } else {
      next.delete("minPrice");
      next.delete("maxPrice");
    }
    const path = category ? `/sklep/kategoria/${category}` : "/sklep";
    const qs = next.toString();
    router.push(qs ? `${path}?${qs}` : path);
    onClose();
  }

  function reset() {
    setSort("polecane");
    setPromo(false);
    setCategory(null);
    setMinGr(globalMinGr);
    setMaxGr(globalMaxGr);
  }

  const categoryName =
    (category && categories.find((c) => c.slug === category)?.name) || "Wszystkie";

  if (!mounted) return null;

  return createPortal(
    <div
      className={`fixed inset-0 z-[70] transition-[visibility] duration-300 ${open ? "visible" : "invisible"}`}
      aria-hidden={!open}
    >
      {/* Tło (komputer/tablet) */}
      <div
        onClick={onClose}
        className={`absolute inset-0 bg-black/50 transition-opacity duration-300 ${open ? "opacity-100" : "opacity-0"}`}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Sortowanie i filtry"
        className={`absolute inset-y-0 right-0 flex w-full flex-col bg-background shadow-2xl transition-transform duration-300 ease-out sm:max-w-md ${open ? "translate-x-0" : "translate-x-full"}`}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-border px-5">
          <h2 className="text-base font-semibold uppercase tracking-wider">Filtry</h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Zamknij filtry"
            className="-mr-2 rounded-full p-2 text-foreground transition hover:bg-muted"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain">
          <Section title="Sortuj" summary={SHOP_SORTS.find((s) => s.key === sort)?.label} defaultOpen>
            <ul role="radiogroup" aria-label="Sortuj" className="space-y-1">
              {SHOP_SORTS.map((s) => (
                <li key={s.key}>
                  <OptionRow
                    selected={sort === s.key}
                    onClick={() => setSort(s.key)}
                    label={s.label}
                  />
                </li>
              ))}
            </ul>
          </Section>

          <Section
            title="Cena"
            summary={priceActive ? `${formatPrice(minGr)} – ${formatPrice(maxGr)}` : undefined}
          >
            <div className="space-y-4 px-1 pb-1">
              <div className="flex items-center justify-between text-sm font-semibold text-primary">
                <span>{formatPrice(minGr)}</span>
                <span>{formatPrice(maxGr)}</span>
              </div>
              <DualRange
                min={globalMinGr}
                max={globalMaxGr}
                step={100}
                valueMin={minGr}
                valueMax={maxGr}
                onChangeMin={setMinGr}
                onChangeMax={setMaxGr}
              />
            </div>
          </Section>

          <Section title="Kategorie" summary={category ? categoryName : undefined}>
            <ul role="radiogroup" aria-label="Kategorie" className="space-y-1">
              <li>
                <OptionRow
                  selected={category === null}
                  onClick={() => setCategory(null)}
                  label="Wszystkie"
                />
              </li>
              {parents.map((parent) => {
                const children = categories.filter((c) => c.parent_id === parent.id);
                return (
                  <li key={parent.id}>
                    <OptionRow
                      selected={category === parent.slug}
                      onClick={() => setCategory(parent.slug)}
                      label={parent.name}
                    />
                    {children.length > 0 && (
                      <ul className="ml-4 mt-1 space-y-1 border-l border-border pl-2">
                        {children.map((child) => (
                          <li key={child.id}>
                            <OptionRow
                              selected={category === child.slug}
                              onClick={() => setCategory(child.slug)}
                              label={child.name}
                              small
                            />
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          </Section>

          <Section title="Promocje" summary={promo ? "Tylko promocje" : undefined}>
            <label className="flex cursor-pointer items-center justify-between gap-4 rounded-lg px-2 py-2">
              <span className="text-sm">Tylko produkty w promocji</span>
              <button
                type="button"
                role="switch"
                aria-checked={promo}
                onClick={() => setPromo((v) => !v)}
                className={`relative h-7 w-12 shrink-0 rounded-full transition ${promo ? "bg-teal-500" : "bg-muted-foreground/30"}`}
              >
                <span
                  className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${promo ? "left-[calc(100%-1.625rem)]" : "left-0.5"}`}
                />
              </button>
            </label>
          </Section>
        </div>

        <div className="shrink-0 border-t border-border bg-background px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="flex gap-3">
            <button
              type="button"
              onClick={reset}
              disabled={!dirty}
              className="h-12 shrink-0 rounded-xl border border-border px-4 text-sm font-semibold transition hover:bg-muted disabled:opacity-40"
            >
              Wyczyść
            </button>
            <button
              type="button"
              onClick={apply}
              disabled={count === 0}
              className="h-12 flex-1 rounded-xl bg-teal-500 text-sm font-bold uppercase tracking-widest text-white transition hover:bg-teal-600 active:scale-[0.98] disabled:opacity-50"
            >
              {count === 0 ? "Brak wyników" : `Filtruj (${count} ${plural(count)})`}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function Section({
  title,
  summary,
  defaultOpen = false,
  children,
}: {
  title: string;
  summary?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(defaultOpen);
  return (
    <div className="border-b border-border">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center gap-3 px-5 py-4 text-left"
      >
        <span className="text-base">{title}</span>
        {summary && (
          <span className="ml-auto truncate text-sm font-medium text-teal-600 dark:text-teal-400">
            {summary}
          </span>
        )}
        <ChevronDown
          className={`h-5 w-5 shrink-0 text-muted-foreground transition-transform ${summary ? "" : "ml-auto"} ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && <div className="px-4 pb-4">{children}</div>}
    </div>
  );
}

function OptionRow({
  selected,
  onClick,
  label,
  small = false,
}: {
  selected: boolean;
  onClick: () => void;
  label: string;
  small?: boolean;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onClick}
      className={`flex w-full items-center justify-between gap-3 rounded-lg px-2 text-left transition ${small ? "py-1.5 text-[13px]" : "py-2 text-sm"} ${
        selected ? "bg-teal-500/10 font-semibold text-teal-700 dark:text-teal-300" : "hover:bg-muted"
      }`}
    >
      <span>{label}</span>
      {selected && <Check className="h-4 w-4 shrink-0" />}
    </button>
  );
}
