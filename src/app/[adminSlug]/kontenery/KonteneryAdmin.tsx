"use client";

import * as React from "react";
import { ArrowDown, ArrowUp, Film, ImageIcon, Loader2, Music2, Plus, Save, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { thumbUrl } from "@/lib/images";
import {
  ShopCollection,
  type CollectionProduct,
  type ShopCollectionData,
} from "@/components/shop/ShopCollection";
import { tiktokVideoId, withFeaturedFirst, type ShopCollectionRow } from "@/lib/shopCollections";

type Draft = Omit<ShopCollectionRow, "id" | "created_at"> & { id: string | null; key: string };
type Cat = { slug: string; name: string };

const inputCls =
  "w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring";

const MEDIA: { value: Draft["media_type"]; label: string; icon: React.ReactNode }[] = [
  { value: "video", label: "Film", icon: <Film className="h-4 w-4" /> },
  { value: "image", label: "Zdjęcie", icon: <ImageIcon className="h-4 w-4" /> },
  { value: "tiktok", label: "TikTok", icon: <Music2 className="h-4 w-4" /> },
  { value: "none", label: "Bez — pierwszy produkt", icon: null },
];

function toDraft(r: ShopCollectionRow): Draft {
  return { ...r, key: r.id };
}
function emptyDraft(sort: number): Draft {
  return {
    id: null,
    key: `new-${Date.now()}`,
    title: "",
    subtitle: "",
    category_slug: "",
    media_type: "video",
    video_url: null,
    image_url: null,
    tiktok_url: null,
    featured_slug: null,
    max_products: 12,
    active: true,
    sort_order: sort,
  };
}

async function uploadToStorage(file: File): Promise<string> {
  const res = await fetch("/api/admin/shop-collections/upload-url", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type: file.type, size: file.size }),
  });
  const j = await res.json();
  if (!res.ok) throw new Error(j.error ?? "Nie udało się przygotować wgrywania.");
  const supabase = createSupabaseBrowserClient();
  const { error } = await supabase.storage
    .from("shop-media")
    .uploadToSignedUrl(j.path, j.token, file, { contentType: file.type, cacheControl: "31536000" });
  if (error) throw new Error(error.message);
  return j.publicUrl as string;
}

export function KonteneryAdmin() {
  const [drafts, setDrafts] = React.useState<Draft[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [cats, setCats] = React.useState<Cat[]>([]);
  const [everyN, setEveryN] = React.useState(6);
  const [savingN, setSavingN] = React.useState(false);
  const [nMsg, setNMsg] = React.useState<string | null>(null);

  const load = React.useCallback(() => {
    fetch("/api/admin/shop-collections", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        if (j.error) setError(j.error);
        setDrafts((j.collections ?? []).map(toDraft));
        if (j.everyN) setEveryN(j.everyN);
      })
      .catch(() => setError("Nie udało się wczytać kontenerów."));
  }, []);

  React.useEffect(() => {
    load();
    createSupabaseBrowserClient()
      .from("categories")
      .select("slug, name")
      .order("sort_order", { ascending: true })
      .then(({ data }) => setCats((data ?? []) as Cat[]));
  }, [load]);

  async function saveEveryN() {
    setSavingN(true);
    setNMsg(null);
    const res = await fetch("/api/admin/shop-collections/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ everyN }),
    });
    const j = await res.json().catch(() => ({}));
    setSavingN(false);
    setNMsg(res.ok ? "Zapisano." : j.error ?? "Błąd zapisu.");
  }

  async function move(idx: number, dir: -1 | 1) {
    if (!drafts) return;
    const list = [...drafts];
    const j = idx + dir;
    if (j < 0 || j >= list.length) return;
    [list[idx], list[j]] = [list[j], list[idx]];
    const renumbered = list.map((d, i) => ({ ...d, sort_order: i }));
    setDrafts(renumbered);
    // Zapisz nową kolejność dla już zapisanych kontenerów.
    await Promise.all(
      renumbered
        .filter((d) => d.id)
        .map((d) =>
          fetch(`/api/admin/shop-collections/${d.id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(d),
          }),
        ),
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Kontenery w sklepie</h1>
        <p className="text-sm text-muted-foreground">
          Duże kontenery wplatane między kafelki w kategorii „Wszystkie” — tylko na telefonie i
          tablecie. Duży kwadrat (film, zdjęcie albo TikTok), a pod nim przewijany pasek produktów
          z wybranej kategorii. Pierwsze kliknięcie w produkt pokazuje go na dużym kwadracie,
          drugie przenosi na stronę produktu.
        </p>
      </div>

      {error && (
        <p className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-border bg-card p-4">
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Kontener co ile kafelków</span>
          <input
            type="number"
            min={2}
            max={30}
            value={everyN}
            onChange={(e) => setEveryN(Number(e.target.value))}
            className={`${inputCls} w-28`}
          />
        </label>
        <Button type="button" variant="outline" onClick={saveEveryN} disabled={savingN}>
          {savingN ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Zapisz
        </Button>
        {nMsg && <span className="pb-2 text-sm text-muted-foreground">{nMsg}</span>}
      </div>

      <Button
        type="button"
        onClick={() => setDrafts((d) => [...(d ?? []), emptyDraft((d ?? []).length)])}
      >
        <Plus className="h-4 w-4" /> Nowy kontener
      </Button>

      {drafts === null ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Wczytywanie…
        </p>
      ) : drafts.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          Nie masz jeszcze żadnego kontenera. Dodaj pierwszy przyciskiem powyżej.
        </p>
      ) : (
        <div className="space-y-6">
          {drafts.map((d, i) => (
            <CollectionEditor
              key={d.key}
              index={i}
              total={drafts.length}
              initial={d}
              cats={cats}
              onMove={(dir) => move(i, dir)}
              onSaved={(row) =>
                setDrafts((list) => (list ?? []).map((x) => (x.key === d.key ? { ...toDraft(row), key: d.key } : x)))
              }
              onRemoved={() => setDrafts((list) => (list ?? []).filter((x) => x.key !== d.key))}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function CollectionEditor({
  index,
  total,
  initial,
  cats,
  onMove,
  onSaved,
  onRemoved,
}: {
  index: number;
  total: number;
  initial: Draft;
  cats: Cat[];
  onMove: (dir: -1 | 1) => void;
  onSaved: (row: ShopCollectionRow) => void;
  onRemoved: () => void;
}) {
  const [d, setD] = React.useState<Draft>(initial);
  const [saving, setSaving] = React.useState(false);
  const [uploading, setUploading] = React.useState<null | "video" | "image">(null);
  const [msg, setMsg] = React.useState<{ ok: boolean; text: string } | null>(null);
  // Wszystkie produkty z kategorii (do wyboru głównego produktu i podglądu).
  const [catProducts, setCatProducts] = React.useState<CollectionProduct[]>([]);
  const products = React.useMemo(
    () => withFeaturedFirst(catProducts, d.featured_slug).slice(0, d.max_products),
    [catProducts, d.featured_slug, d.max_products],
  );

  React.useEffect(() => setD((cur) => ({ ...cur, sort_order: initial.sort_order })), [initial.sort_order]);

  // Produkty z wybranej kategorii — do podglądu.
  React.useEffect(() => {
    if (!d.category_slug) {
      setCatProducts([]);
      return;
    }
    createSupabaseBrowserClient()
      .from("shop_products")
      .select("slug, title, price_grosze, sale_price_grosze, images")
      .eq("is_published", true)
      .contains("categories", [d.category_slug])
      .order("created_at", { ascending: false })
      .limit(120)
      .then(({ data }) =>
        setCatProducts(
          (data ?? []).map((p) => {
            const img = (p.images as string[] | null)?.[0] ?? null;
            return {
              slug: p.slug as string,
              title: p.title as string,
              image: img,
              thumb: thumbUrl(img),
              priceGrosze: p.price_grosze as number,
              salePriceGrosze: (p.sale_price_grosze as number | null) ?? null,
            };
          }),
        ),
      );
  }, [d.category_slug]);

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => {
    setMsg(null);
    setD((cur) => ({ ...cur, [k]: v }));
  };

  async function upload(kind: "video" | "image", file: File) {
    setUploading(kind);
    setMsg(null);
    try {
      const url = await uploadToStorage(file);
      set(kind === "video" ? "video_url" : "image_url", url);
      setMsg({ ok: true, text: kind === "video" ? "Film wgrany — pamiętaj o „Zapisz”." : "Zdjęcie wgrane — pamiętaj o „Zapisz”." });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Błąd wgrywania." });
    } finally {
      setUploading(null);
    }
  }

  async function save() {
    setSaving(true);
    setMsg(null);
    const res = await fetch(d.id ? `/api/admin/shop-collections/${d.id}` : "/api/admin/shop-collections", {
      method: d.id ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(d),
    });
    const j = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) {
      setMsg({ ok: false, text: j.error ?? "Błąd zapisu." });
      return;
    }
    setD((cur) => ({ ...cur, id: j.collection.id }));
    onSaved(j.collection);
    setMsg({ ok: true, text: "Zapisano. Kontener jest już w sklepie." });
  }

  async function remove() {
    if (!d.id) return onRemoved();
    if (!confirm(`Usunąć kontener „${d.title}”?`)) return;
    const res = await fetch(`/api/admin/shop-collections/${d.id}`, { method: "DELETE" });
    if (res.ok) onRemoved();
    else setMsg({ ok: false, text: "Nie udało się usunąć." });
  }

  const preview: ShopCollectionData = {
    id: d.key,
    title: d.title || "Tytuł kontenera",
    subtitle: d.subtitle || undefined,
    href: `/sklep/kategoria/${d.category_slug}`,
    video: d.media_type === "video" ? d.video_url ?? undefined : undefined,
    image:
      d.media_type === "image" || d.media_type === "video" ? d.image_url ?? undefined : undefined,
    tiktokId: d.media_type === "tiktok" ? tiktokVideoId(d.tiktok_url) ?? undefined : undefined,
    products,
  };

  return (
    <div className="grid gap-6 rounded-2xl border border-border bg-card p-4 lg:grid-cols-[1fr_380px]">
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-semibold text-muted-foreground">
            Kontener {index + 1} {d.id ? "" : "(niezapisany)"}
          </p>
          <div className="flex gap-1">
            <Button type="button" variant="outline" size="sm" onClick={() => onMove(-1)} disabled={index === 0} aria-label="W górę">
              <ArrowUp className="h-4 w-4" />
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => onMove(1)} disabled={index === total - 1} aria-label="W dół">
              <ArrowDown className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" checked={d.active} onChange={(e) => set("active", e.target.checked)} />
          Włączony (widoczny w sklepie)
        </label>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-sm font-medium">Tytuł</span>
            <input value={d.title} onChange={(e) => set("title", e.target.value)} placeholder="Bestsellery" className={inputCls} />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium">Podpis (opcjonalnie)</span>
            <input value={d.subtitle ?? ""} onChange={(e) => set("subtitle", e.target.value)} placeholder="Te kubki znikają najszybciej" className={inputCls} />
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-[1fr_140px]">
          <label className="block">
            <span className="mb-1 block text-sm font-medium">Kategoria produktów w pasku</span>
            <select value={d.category_slug} onChange={(e) => {
                set("category_slug", e.target.value);
                set("featured_slug", null); // główny produkt z innej kategorii już nie pasuje
              }} className={inputCls}>
              <option value="">— wybierz kategorię —</option>
              {cats.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium">Ile produktów</span>
            <input type="number" min={3} max={30} value={d.max_products} onChange={(e) => set("max_products", Number(e.target.value))} className={inputCls} />
          </label>
        </div>

        <div>
          <span className="mb-1 block text-sm font-medium">Duży obraz</span>
          <div className="flex flex-wrap gap-2">
            {MEDIA.map((m) => (
              <button
                key={m.value}
                type="button"
                onClick={() => set("media_type", m.value)}
                className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm transition ${
                  d.media_type === m.value ? "border-primary bg-primary/10 font-semibold text-primary" : "border-border hover:bg-muted"
                }`}
              >
                {m.icon}
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {d.media_type === "video" && (
          <div className="space-y-2 rounded-xl bg-muted/50 p-3">
            <FilePick
              label={d.video_url ? "Zmień film" : "Wgraj film (MP4, max 100 MB)"}
              accept="video/mp4,video/webm,video/quicktime"
              busy={uploading === "video"}
              onFile={(f) => upload("video", f)}
            />
            {d.video_url && <p className="break-all text-xs text-muted-foreground">Film: {d.video_url.split("/").pop()}</p>}
            <FilePick
              label={d.image_url ? "Zmień okładkę filmu" : "Okładka filmu (opcjonalnie)"}
              accept="image/jpeg,image/png,image/webp"
              busy={uploading === "image"}
              onFile={(f) => upload("image", f)}
            />
            <p className="text-xs text-muted-foreground">
              Najlepiej krótki film 5–15 s, kwadratowy albo pionowy. Gra sam, bez dźwięku, w pętli.
            </p>
          </div>
        )}

        {d.media_type === "image" && (
          <div className="space-y-2 rounded-xl bg-muted/50 p-3">
            <FilePick
              label={d.image_url ? "Zmień zdjęcie" : "Wgraj zdjęcie (najlepiej kwadratowe)"}
              accept="image/jpeg,image/png,image/webp"
              busy={uploading === "image"}
              onFile={(f) => upload("image", f)}
            />
          </div>
        )}

        {d.media_type === "tiktok" && (
          <div className="space-y-2 rounded-xl bg-muted/50 p-3">
            <input
              value={d.tiktok_url ?? ""}
              onChange={(e) => set("tiktok_url", e.target.value)}
              placeholder="https://www.tiktok.com/@konto/video/7281234567890123456"
              className={inputCls}
            />
            <p className="text-xs text-muted-foreground">
              Uwaga: klient, który nie był wcześniej na TikToku, zobaczy najpierw okno zgody
              na cookies TikToka i film nie włączy się sam. Na odtwarzaczu są też ikonki
              TikToka (serduszka, komentarze). Zalecamy wgrać ten sam film jako plik MP4
              (opcja „Film”) — w aplikacji TikTok: Udostępnij → Zapisz film.
            </p>
          </div>
        )}

        {catProducts.length > 0 && (
          <div>
            <span className="mb-1 block text-sm font-medium">Główny produkt</span>
            <p className="mb-2 text-xs text-muted-foreground">
              Kliknij produkt, który ma być pierwszy w pasku
              {d.media_type === "none" ? " i na dużym kwadracie" : ""}. Bez wyboru — najnowszy
              produkt z kategorii.
            </p>
            <div className="grid max-h-72 grid-cols-4 gap-2 overflow-y-auto rounded-xl bg-muted/50 p-2 sm:grid-cols-6">
              {catProducts.map((p) => {
                const on = (d.featured_slug ?? catProducts[0]?.slug) === p.slug;
                return (
                  <button
                    key={p.slug}
                    type="button"
                    title={p.title}
                    onClick={() => set("featured_slug", p.slug)}
                    aria-pressed={on}
                    className={`relative aspect-square overflow-hidden rounded-lg bg-card ring-2 ring-offset-1 transition ${
                      on ? "ring-primary" : "ring-transparent hover:ring-border"
                    }`}
                  >
                    {p.thumb ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.thumb} alt={p.title} loading="lazy" className="h-full w-full object-cover" />
                    ) : (
                      <span className="p-1 text-[10px]">{p.title}</span>
                    )}
                    {on && (
                      <span className="absolute inset-x-0 bottom-0 bg-primary py-0.5 text-center text-[10px] font-bold text-primary-foreground">
                        główny
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {msg && (
          <p className={`text-sm ${msg.ok ? "text-emerald-600" : "text-destructive"}`}>{msg.text}</p>
        )}

        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={save} disabled={saving || Boolean(uploading)}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Zapisz
          </Button>
          <Button type="button" variant="outline" onClick={remove}>
            <Trash2 className="h-4 w-4" /> Usuń
          </Button>
        </div>
      </div>

      <div>
        <p className="mb-2 text-sm font-semibold text-muted-foreground">Podgląd na telefonie</p>
        <div className="mx-auto max-w-[380px] overflow-hidden rounded-3xl border-4 border-foreground/80 bg-background px-5">
          {products.length ? (
            <ShopCollection data={preview} forceVisible />
          ) : (
            <p className="py-16 text-center text-sm text-muted-foreground">
              Wybierz kategorię z produktami, żeby zobaczyć podgląd.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function FilePick({
  label,
  accept,
  busy,
  onFile,
}: {
  label: string;
  accept: string;
  busy: boolean;
  onFile: (f: File) => void;
}) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-sm font-medium hover:bg-muted">
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
      {busy ? "Wgrywanie…" : label}
      <input
        type="file"
        accept={accept}
        className="hidden"
        disabled={busy}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFile(f);
          e.target.value = "";
        }}
      />
    </label>
  );
}
