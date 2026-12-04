"use client";

import * as React from "react";
import { Plus, Save, Trash2, Search, X, Upload, Loader2, Timer, Megaphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Countdown } from "@/components/promo/Countdown";
import { formatPrice } from "@/lib/utils";
import { DEFAULT_PROMO_BAR, type PromoBar, type PromoCampaign } from "@/lib/promo";

export type ProductOption = {
  slug: string;
  title: string;
  image: string | null;
  price_grosze: number;
};

export type CodeOption = {
  code: string;
  type: string;
  value: number | null;
  active: boolean;
};

function codeLabel(c: CodeOption): string {
  const v =
    c.type === "percent"
      ? `-${c.value}%`
      : c.type === "fixed"
        ? `-${formatPrice(c.value ?? 0)}`
        : c.type === "free_shipping"
          ? "darmowa dostawa"
          : c.type;
  return `${c.code} (${v})${c.active ? "" : " — nieaktywny"}`;
}

type Campaign = PromoCampaign & { product_slugs: string[] };
type Draft = Omit<Campaign, "id" | "created_at"> & { id: string | null };

const BAR_PRESETS = ["#e11d48", "#000000", "#f97316", "#16a34a", "#2563eb", "#7c3aed", "#14b8a6"];

/** ISO → wartość dla <input type="datetime-local"> (czas lokalny). */
function toLocal(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const off = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - off).toISOString().slice(0, 16);
}
function fromLocal(v: string): string | null {
  return v ? new Date(v).toISOString() : null;
}

function emptyDraft(): Draft {
  return {
    id: null,
    title: "",
    description: "",
    code: "",
    image_url: null,
    starts_at: null,
    ends_at: null,
    show_countdown: true,
    all_products: true,
    active: true,
    sort_order: 0,
    product_slugs: [],
  };
}

function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-3 text-sm">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition ${
          checked ? "bg-primary" : "bg-muted-foreground/30"
        }`}
      >
        <span
          className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
            checked ? "translate-x-6" : "translate-x-1"
          }`}
        />
      </button>
      <span className="font-medium">{label}</span>
    </label>
  );
}

const inputCls =
  "w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring";

export function PasekAdmin({
  products,
  codes,
}: {
  products: ProductOption[];
  codes: CodeOption[];
}) {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Pasek / Promocje</h1>
        <p className="text-sm text-muted-foreground">
          Kolorowy pasek u góry każdej strony, promocje na stronie /promocje i zegar na
          stronie produktu.
        </p>
      </div>
      <BarEditor />
      <CampaignsEditor products={products} codes={codes} />
    </div>
  );
}

/* ============================== PASEK ============================== */

function BarEditor() {
  const [bar, setBar] = React.useState<PromoBar>(DEFAULT_PROMO_BAR);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [msg, setMsg] = React.useState<{ ok: boolean; text: string } | null>(null);

  React.useEffect(() => {
    fetch("/api/admin/promo-bar")
      .then((r) => r.json())
      .then((j) => {
        if (j.bar) setBar({ ...DEFAULT_PROMO_BAR, ...j.bar });
        if (j.error) setMsg({ ok: false, text: j.error });
      })
      .finally(() => setLoading(false));
  }, []);

  const set = <K extends keyof PromoBar>(k: K, v: PromoBar[K]) =>
    setBar((b) => ({ ...b, [k]: v }));

  async function save() {
    setSaving(true);
    setMsg(null);
    const res = await fetch("/api/admin/promo-bar", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(bar),
    });
    const j = await res.json().catch(() => ({}));
    setSaving(false);
    setMsg(res.ok ? { ok: true, text: "Zapisano pasek." } : { ok: false, text: j.error ?? "Błąd zapisu" });
    // Odśwież pasek na górze strony od razu (bez przechodzenia na inną podstronę).
    if (res.ok) window.dispatchEvent(new Event("promo-bar:updated"));
  }

  const expired =
    bar.show_countdown && bar.ends_at && new Date(bar.ends_at).getTime() <= Date.now();

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <div className="mb-4 flex items-center gap-2">
        <Megaphone className="h-5 w-5 text-primary" />
        <h2 className="text-lg font-semibold">Pasek u góry strony</h2>
      </div>

      {loading ? (
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      ) : (
        <div className="space-y-5">
          <Switch
            checked={bar.enabled}
            onChange={(v) => set("enabled", v)}
            label={bar.enabled ? "Pasek włączony" : "Pasek wyłączony"}
          />

          <div>
            <label className="mb-1 block text-sm font-medium">Tekst paska</label>
            <input
              className={inputCls}
              value={bar.text}
              maxLength={300}
              placeholder="np. 🖤 BLACK FRIDAY 🖤 -20% na wszystko z kodem: BF20"
              onChange={(e) => set("text", e.target.value)}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium">Kolor paska</label>
              <div className="flex flex-wrap items-center gap-2">
                {BAR_PRESETS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => set("bg_color", c)}
                    className={`h-8 w-8 rounded-full border-2 ${
                      bar.bg_color.toLowerCase() === c ? "border-foreground" : "border-transparent"
                    }`}
                    style={{ background: c }}
                    aria-label={c}
                  />
                ))}
                <input
                  type="color"
                  value={bar.bg_color}
                  onChange={(e) => set("bg_color", e.target.value)}
                  className="h-8 w-10 cursor-pointer rounded border border-border bg-transparent"
                  title="Własny kolor"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Kolor tekstu</label>
              <div className="flex items-center gap-2">
                {["#ffffff", "#000000"].map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => set("text_color", c)}
                    className={`h-8 w-8 rounded-full border-2 ${
                      bar.text_color.toLowerCase() === c ? "border-primary" : "border-border"
                    }`}
                    style={{ background: c }}
                    aria-label={c}
                  />
                ))}
                <input
                  type="color"
                  value={bar.text_color}
                  onChange={(e) => set("text_color", e.target.value)}
                  className="h-8 w-10 cursor-pointer rounded border border-border bg-transparent"
                  title="Własny kolor"
                />
              </div>
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-border p-4">
            <Switch
              checked={bar.show_countdown}
              onChange={(v) => set("show_countdown", v)}
              label={bar.show_countdown ? "Zegar widoczny" : "Zegar niewidoczny"}
            />
            {bar.show_countdown && (
              <div>
                <label className="mb-1 block text-sm font-medium">
                  Odliczaj do (data i godzina końca)
                </label>
                <input
                  type="datetime-local"
                  className={`${inputCls} sm:max-w-xs`}
                  value={toLocal(bar.ends_at)}
                  onChange={(e) => set("ends_at", fromLocal(e.target.value))}
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  Gdy czas minie, pasek sam zniknie ze strony.
                </p>
              </div>
            )}
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">Link po kliknięciu</label>
            <input
              className={`${inputCls} sm:max-w-xs`}
              value={bar.link}
              onChange={(e) => set("link", e.target.value)}
              placeholder="/promocje"
            />
          </div>

          <div>
            <p className="mb-1 text-sm font-medium">Podgląd</p>
            <div
              className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-lg px-4 py-2.5 text-center text-sm font-semibold"
              style={{ background: bar.bg_color, color: bar.text_color }}
            >
              <span>{bar.text || "Tu pojawi się tekst paska"}</span>
              {bar.show_countdown && bar.ends_at && (
                <Countdown endsAt={bar.ends_at} className="rounded bg-black/20 px-2 py-0.5" />
              )}
            </div>
            {expired && (
              <p className="mt-1 text-xs text-amber-600">
                Czas już minął — pasek jest ukryty na stronie. Ustaw nową datę.
              </p>
            )}
          </div>

          <div className="flex items-center gap-3">
            <Button onClick={save} disabled={saving} className="gap-2">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Zapisz pasek
            </Button>
            {msg && (
              <span className={`text-sm ${msg.ok ? "text-emerald-600" : "text-red-600"}`}>
                {msg.text}
              </span>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

/* ============================ PROMOCJE ============================ */

function CampaignsEditor({
  products,
  codes,
}: {
  products: ProductOption[];
  codes: CodeOption[];
}) {
  const [campaigns, setCampaigns] = React.useState<Campaign[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [selectedId, setSelectedId] = React.useState<string | "new" | null>(null);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [codeList, setCodeList] = React.useState<CodeOption[]>(codes);

  React.useEffect(() => {
    fetch("/api/admin/promo-campaigns")
      .then((r) => r.json())
      .then((j) => {
        if (j.error) setLoadError(j.error);
        const list: Campaign[] = j.campaigns ?? [];
        setCampaigns(list);
        setSelectedId(list[0]?.id ?? null);
      })
      .finally(() => setLoading(false));
  }, []);

  const selected =
    selectedId === "new" ? null : campaigns.find((c) => c.id === selectedId) ?? null;

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <div className="mb-4 flex items-center gap-2">
        <Timer className="h-5 w-5 text-primary" />
        <h2 className="text-lg font-semibold">Promocje (strona /promocje + zegar na produkcie)</h2>
      </div>

      {loading ? (
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      ) : (
        <>
          {loadError && <p className="mb-3 text-sm text-red-600">{loadError}</p>}

          {/* Zakładki promocji w poziomie */}
          <div className="-mx-1 mb-5 flex gap-2 overflow-x-auto px-1 pb-1">
            {campaigns.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedId(c.id)}
                className={`flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition ${
                  selectedId === c.id
                    ? "bg-primary text-primary-foreground"
                    : "border border-border hover:bg-muted"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${c.active ? "bg-emerald-500" : "bg-muted-foreground/40"}`}
                />
                {c.title}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setSelectedId("new")}
              className={`flex shrink-0 items-center gap-1.5 rounded-full border border-dashed px-4 py-2 text-sm font-medium transition ${
                selectedId === "new" ? "border-primary text-primary" : "border-border hover:bg-muted"
              }`}
            >
              <Plus className="h-4 w-4" />
              Nowa promocja
            </button>
          </div>

          {selectedId == null ? (
            <p className="text-sm text-muted-foreground">
              Brak promocji. Kliknij „Nowa promocja”, np. Black Friday albo Mikołajki.
            </p>
          ) : (
            <CampaignForm
              key={selectedId}
              initial={selected ?? emptyDraft()}
              products={products}
              codes={codeList}
              onCodeCreated={(c) => setCodeList((l) => [c, ...l.filter((x) => x.code !== c.code)])}
              onSaved={(c) => {
                setCampaigns((list) => {
                  const i = list.findIndex((x) => x.id === c.id);
                  if (i === -1) return [...list, c];
                  const next = [...list];
                  next[i] = c;
                  return next;
                });
                setSelectedId(c.id);
              }}
              onDeleted={(id) => {
                setCampaigns((list) => {
                  const next = list.filter((x) => x.id !== id);
                  setSelectedId(next[0]?.id ?? null);
                  return next;
                });
              }}
            />
          )}
        </>
      )}
    </section>
  );
}

function CampaignForm({
  initial,
  products,
  codes,
  onCodeCreated,
  onSaved,
  onDeleted,
}: {
  initial: Draft | Campaign;
  products: ProductOption[];
  codes: CodeOption[];
  onCodeCreated: (c: CodeOption) => void;
  onSaved: (c: Campaign) => void;
  onDeleted: (id: string) => void;
}) {
  const [d, setD] = React.useState<Draft>({ ...emptyDraft(), ...initial });
  const [saving, setSaving] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const [msg, setMsg] = React.useState<{ ok: boolean; text: string } | null>(null);
  const [query, setQuery] = React.useState("");

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));

  const bySlug = React.useMemo(() => new Map(products.map((p) => [p.slug, p])), [products]);
  const chosen = new Set(d.product_slugs);
  const results = query.trim()
    ? products
        .filter(
          (p) =>
            !chosen.has(p.slug) &&
            `${p.title} ${p.slug}`.toLowerCase().includes(query.trim().toLowerCase()),
        )
        .slice(0, 12)
    : [];

  async function uploadImage(file: File) {
    setUploading(true);
    const form = new FormData();
    form.append("file", file);
    form.append("device", "desktop");
    const res = await fetch("/api/admin/banners/upload", { method: "POST", body: form });
    const j = await res.json().catch(() => ({}));
    setUploading(false);
    if (res.ok && j.url) set("image_url", j.url);
    else setMsg({ ok: false, text: j.error ?? "Błąd wgrywania zdjęcia" });
  }

  async function save() {
    if (!d.title.trim()) {
      setMsg({ ok: false, text: "Podaj nazwę promocji." });
      return;
    }
    if (d.show_countdown && !d.ends_at) {
      setMsg({ ok: false, text: "Zegar jest włączony — ustaw datę końca." });
      return;
    }
    setSaving(true);
    setMsg(null);
    const res = await fetch(
      d.id ? `/api/admin/promo-campaigns/${d.id}` : "/api/admin/promo-campaigns",
      {
        method: d.id ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(d),
      },
    );
    const j = await res.json().catch(() => ({}));
    setSaving(false);
    if (res.ok && j.campaign) {
      setMsg({ ok: true, text: "Zapisano promocję." });
      setD({ ...emptyDraft(), ...j.campaign });
      onSaved(j.campaign);
    } else {
      setMsg({ ok: false, text: j.error ?? "Błąd zapisu" });
    }
  }

  async function remove() {
    if (!d.id) return;
    if (!confirm(`Usunąć promocję „${d.title}”? Tego nie da się cofnąć.`)) return;
    const res = await fetch(`/api/admin/promo-campaigns/${d.id}`, { method: "DELETE" });
    if (res.ok) onDeleted(d.id);
    else setMsg({ ok: false, text: "Nie udało się usunąć." });
  }

  const ended = d.ends_at && new Date(d.ends_at).getTime() <= Date.now();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <Switch
          checked={d.active}
          onChange={(v) => set("active", v)}
          label={d.active ? "Promocja włączona" : "Promocja wyłączona"}
        />
        {ended && (
          <span className="rounded-full bg-amber-500/15 px-3 py-1 text-xs font-medium text-amber-700">
            Zakończona — nie jest już widoczna
          </span>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-sm font-medium">Nazwa promocji</label>
          <input
            className={inputCls}
            value={d.title}
            maxLength={120}
            placeholder="np. Black Friday"
            onChange={(e) => set("title", e.target.value)}
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">Kod rabatowy (opcjonalnie)</label>
          <select
            className={inputCls}
            value={d.code ?? ""}
            onChange={(e) => set("code", e.target.value)}
          >
            <option value="">— bez kodu —</option>
            {d.code && !codes.some((c) => c.code === d.code) && (
              <option value={d.code}>{d.code} (nie istnieje w Rabatach!)</option>
            )}
            {codes.map((c) => (
              <option key={c.code} value={c.code}>
                {codeLabel(c)}
              </option>
            ))}
          </select>
          {(() => {
            const sel = codes.find((c) => c.code === d.code);
            if (d.code && !sel)
              return (
                <p className="mt-1 text-xs text-red-600">
                  Tego kodu nie ma w zakładce „Rabaty” — nie zadziała i cena nie będzie obniżona.
                </p>
              );
            if (sel && !sel.active)
              return (
                <p className="mt-1 text-xs text-amber-600">
                  Kod jest nieaktywny lub wygasł — włącz go w zakładce „Rabaty”.
                </p>
              );
            return (
              <p className="mt-1 text-xs text-muted-foreground">
                Kod % lub zł pokaże przekreśloną cenę i cenę po kodzie na stronie produktu.
              </p>
            );
          })()}
          <NewCodeInline
            endsAt={d.ends_at}
            onCreated={(c) => {
              onCodeCreated(c);
              set("code", c.code);
              setMsg({ ok: true, text: `Kod ${c.code} utworzony — kliknij „Zapisz promocję”.` });
            }}
          />
        </div>
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium">Opis</label>
        <textarea
          className={`${inputCls} min-h-[80px]`}
          value={d.description ?? ""}
          maxLength={2000}
          placeholder="np. -20% na wszystkie kubki tylko do niedzieli!"
          onChange={(e) => set("description", e.target.value)}
        />
      </div>

      {/* Baner */}
      <div>
        <label className="mb-1 block text-sm font-medium">Baner promocji (opcjonalnie)</label>
        {d.image_url ? (
          <div className="relative max-w-md overflow-hidden rounded-xl border border-border">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={d.image_url} alt="" className="aspect-video w-full object-cover" />
            <button
              type="button"
              onClick={() => set("image_url", null)}
              className="absolute right-2 top-2 rounded-full bg-black/60 p-1.5 text-white hover:bg-black/80"
              aria-label="Usuń baner"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <label className="flex max-w-md cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-border px-4 py-6 text-sm text-muted-foreground hover:bg-muted">
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            {uploading ? "Wgrywanie…" : "Wgraj zdjęcie (16:9)"}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) uploadImage(f);
                e.target.value = "";
              }}
            />
          </label>
        )}
      </div>

      {/* Czas i zegar */}
      <div className="space-y-3 rounded-xl border border-border p-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium">Początek (puste = od razu)</label>
            <input
              type="datetime-local"
              className={inputCls}
              value={toLocal(d.starts_at)}
              onChange={(e) => set("starts_at", fromLocal(e.target.value))}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Koniec</label>
            <input
              type="datetime-local"
              className={inputCls}
              value={toLocal(d.ends_at)}
              onChange={(e) => set("ends_at", fromLocal(e.target.value))}
            />
          </div>
        </div>
        <Switch
          checked={d.show_countdown}
          onChange={(v) => set("show_countdown", v)}
          label={
            d.show_countdown
              ? "Zegar widoczny na stronie produktu"
              : "Zegar niewidoczny na stronie produktu"
          }
        />
        <p className="text-xs text-muted-foreground">
          Po upływie daty końca promocja i zegar same znikają ze strony.
        </p>
      </div>

      {/* Produkty */}
      <div className="space-y-3 rounded-xl border border-border p-4">
        <p className="text-sm font-medium">Produkty w promocji</p>
        <div className="inline-flex rounded-lg border border-border p-1">
          {[
            [true, "Wszystkie produkty"],
            [false, "Wybrane produkty"],
          ].map(([val, label]) => (
            <button
              key={String(val)}
              type="button"
              onClick={() => set("all_products", val as boolean)}
              className={`rounded-md px-3 py-1.5 text-sm transition ${
                d.all_products === val ? "bg-primary text-primary-foreground" : "hover:bg-muted"
              }`}
            >
              {label as string}
            </button>
          ))}
        </div>

        {!d.all_products && (
          <>
            <div className="relative max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                className={`${inputCls} pl-9`}
                value={query}
                placeholder="Szukaj produktu po nazwie…"
                onChange={(e) => setQuery(e.target.value)}
              />
              {results.length > 0 && (
                <div className="absolute z-10 mt-1 max-h-72 w-full overflow-y-auto rounded-lg border border-border bg-background shadow-lg">
                  {results.map((p) => (
                    <button
                      key={p.slug}
                      type="button"
                      onClick={() => {
                        set("product_slugs", [...d.product_slugs, p.slug]);
                        setQuery("");
                      }}
                      className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-muted"
                    >
                      <Thumb src={p.image} />
                      <span className="min-w-0 flex-1 truncate">{p.title}</span>
                      <Plus className="h-4 w-4 text-primary" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {d.product_slugs.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nie wybrano jeszcze produktów — wyszukaj i kliknij, aby dodać.
              </p>
            ) : (
              <ul className="divide-y divide-border rounded-lg border border-border">
                {d.product_slugs.map((slug) => {
                  const p = bySlug.get(slug);
                  return (
                    <li key={slug} className="flex items-center gap-3 px-3 py-2 text-sm">
                      <Thumb src={p?.image ?? null} />
                      <span className="min-w-0 flex-1 truncate">{p?.title ?? slug}</span>
                      {p && (
                        <span className="text-xs text-muted-foreground">
                          {formatPrice(p.price_grosze)}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          set(
                            "product_slugs",
                            d.product_slugs.filter((s) => s !== slug),
                          )
                        }
                        className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-red-600"
                        aria-label="Usuń z promocji"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            <p className="text-xs text-muted-foreground">
              Wybrano: {d.product_slugs.length}
            </p>
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={save} disabled={saving} className="gap-2">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {d.id ? "Zapisz promocję" : "Dodaj promocję"}
        </Button>
        {d.id && (
          <Button variant="outline" onClick={remove} className="gap-2 text-red-600">
            <Trash2 className="h-4 w-4" />
            Usuń
          </Button>
        )}
        {msg && (
          <span className={`text-sm ${msg.ok ? "text-emerald-600" : "text-red-600"}`}>
            {msg.text}
          </span>
        )}
      </div>
    </div>
  );
}

function Thumb({ src }: { src: string | null }) {
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" className="h-9 w-9 shrink-0 rounded object-cover" />
  ) : (
    <span className="h-9 w-9 shrink-0 rounded bg-muted" />
  );
}

/** Szybkie utworzenie kodu rabatowego (ten sam mechanizm co zakładka „Rabaty”). */
function NewCodeInline({
  endsAt,
  onCreated,
}: {
  endsAt: string | null;
  onCreated: (c: CodeOption) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const [code, setCode] = React.useState("");
  const [type, setType] = React.useState<"percent" | "fixed">("percent");
  const [value, setValue] = React.useState("20");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
      >
        <Plus className="h-4 w-4" />
        Utwórz nowy kod rabatowy
      </button>
    );
  }

  async function create() {
    setError(null);
    const c = code.trim().toUpperCase();
    if (!/^[A-Z0-9_-]{3,40}$/.test(c)) {
      setError("Kod: min. 3 znaki, tylko litery, cyfry, _ i - (bez spacji).");
      return;
    }
    const num = parseFloat(value.replace(",", "."));
    if (!Number.isFinite(num) || num <= 0 || (type === "percent" && num > 100)) {
      setError(type === "percent" ? "Procent musi być od 1 do 100." : "Kwota musi być większa od 0.");
      return;
    }
    const v = type === "percent" ? Math.round(num) : Math.round(num * 100);
    setBusy(true);
    const res = await fetch("/api/admin/discount-codes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: c,
        type,
        value: v,
        active: true,
        ...(endsAt && new Date(endsAt).getTime() > Date.now() ? { valid_until: endsAt } : {}),
      }),
    });
    const j = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      const msg =
        typeof j.error === "string" && j.error !== "bad_request"
          ? j.error
          : "Nie udało się utworzyć kodu — sprawdź dane.";
      setError(/duplicate|already exists|unique/i.test(msg) ? "Taki kod już istnieje." : msg);
      return;
    }
    onCreated({ code: c, type, value: v, active: true });
    setOpen(false);
    setCode("");
  }

  return (
    <div className="mt-2 space-y-2 rounded-lg border border-primary/30 bg-primary/5 p-3">
      <p className="text-sm font-medium">Nowy kod rabatowy</p>
      <div className="flex flex-wrap gap-2">
        <input
          className={`${inputCls} w-36 font-mono uppercase`}
          value={code}
          placeholder="np. BF20"
          maxLength={40}
          onChange={(e) => setCode(e.target.value.toUpperCase().replace(/\s+/g, ""))}
        />
        <select
          className={`${inputCls} w-28`}
          value={type}
          onChange={(e) => setType(e.target.value as "percent" | "fixed")}
        >
          <option value="percent">%</option>
          <option value="fixed">zł</option>
        </select>
        <input
          className={`${inputCls} w-24`}
          value={value}
          inputMode="decimal"
          onChange={(e) => setValue(e.target.value)}
        />
      </div>
      <p className="text-xs text-muted-foreground">
        Kod zadziała w koszyku{endsAt ? " do końca promocji" : ""}. Znajdziesz go też w zakładce „Rabaty”.
      </p>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex gap-2">
        <Button type="button" size="sm" onClick={create} disabled={busy} className="gap-1">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          Utwórz kod
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={() => setOpen(false)}>
          Anuluj
        </Button>
      </div>
    </div>
  );
}
