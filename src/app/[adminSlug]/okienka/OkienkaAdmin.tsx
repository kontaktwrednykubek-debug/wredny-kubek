"use client";

import * as React from "react";
import { Loader2, Plus, Save, Sparkles, Trash2, Upload, X, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PopupCard } from "@/components/promo/PopupCard";
import type { Popup } from "@/lib/popups";

type Draft = Omit<Popup, "id" | "created_at"> & { id: string | null };

const inputCls =
  "w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring";

const BG_COLORS = ["#b91c1c", "#15803d", "#1d4ed8", "#7c3aed", "#0f172a", "#db2777", "#ea580c"];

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
    text: "",
    code: "",
    image_url: null,
    decoration: "none",
    bg_color: "#b91c1c",
    text_color: "#ffffff",
    button_text: "",
    button_link: "/sklep",
    delay_seconds: 12,
    pages: "all",
    starts_at: null,
    ends_at: null,
    active: false,
    sort_order: 0,
  };
}

/** Gotowy szablon: Mikołajki 6 grudnia z kodem MIKOLAJ26. */
function santaTemplate(): Draft {
  const year = new Date().getFullYear();
  return {
    ...emptyDraft(),
    title: "Mikołaj przyniósł Ci rabat!",
    text:
      "Tylko dziś, 6 grudnia — 20% taniej na wszystkie produkty w sklepie!\n" +
      "Skopiuj kod i wklej go w koszyku. Jutro będzie już za późno… 🎅\n" +
      "(Rabat nie obejmuje Wrednych Boksów.)",
    code: "MIKOLAJ26",
    decoration: "santa",
    bg_color: "#b91c1c",
    text_color: "#ffffff",
    button_text: "Idę na zakupy",
    button_link: "/sklep",
    delay_seconds: 12,
    pages: "all",
    starts_at: new Date(year, 11, 6, 0, 0).toISOString(),
    ends_at: new Date(year, 11, 7, 0, 0).toISOString(),
    active: true,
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

export function OkienkaAdmin() {
  const [popups, setPopups] = React.useState<Popup[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [drafts, setDrafts] = React.useState<Draft[]>([]);

  React.useEffect(() => {
    fetch("/api/admin/popups")
      .then((r) => r.json())
      .then((j) => {
        if (j.error) setError(j.error);
        setPopups(j.popups ?? []);
      })
      .catch(() => setError("Nie udało się wczytać okienek."));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Okienka (popupy)</h1>
        <p className="text-sm text-muted-foreground">
          Wyskakujące okienko na stronach sklepu — pojawia się po kilku sekundach, raz dziennie
          dla każdego klienta. Gdy włączonych jest kilka, pokazuje się pierwsze z listy.
        </p>
      </div>

      {error && (
        <p className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={() => setDrafts((d) => [santaTemplate(), ...d])}>
          <Sparkles className="h-4 w-4" />
          Szablon: Mikołajki (MIKOLAJ26)
        </Button>
        <Button type="button" variant="outline" onClick={() => setDrafts((d) => [emptyDraft(), ...d])}>
          <Plus className="h-4 w-4" />
          Nowe okienko
        </Button>
        <a
          href="/?popup=podglad"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm hover:bg-muted"
        >
          <ExternalLink className="h-4 w-4" />
          Podgląd na stronie
        </a>
      </div>

      {popups === null ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Wczytywanie…
        </p>
      ) : (
        <div className="space-y-6">
          {drafts.map((d, i) => (
            <PopupEditor
              key={`draft-${drafts.length - i}`}
              initial={d}
              onSaved={(p) => {
                setDrafts((all) => all.filter((x) => x !== d));
                setPopups((all) => [...(all ?? []), p]);
              }}
              onDeleted={() => setDrafts((all) => all.filter((x) => x !== d))}
            />
          ))}
          {popups.map((p) => (
            <PopupEditor
              key={p.id}
              initial={{ ...p }}
              onSaved={(np) => setPopups((all) => (all ?? []).map((x) => (x.id === np.id ? np : x)))}
              onDeleted={() => setPopups((all) => (all ?? []).filter((x) => x.id !== p.id))}
            />
          ))}
          {!popups.length && !drafts.length && (
            <p className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              Nie masz jeszcze żadnego okienka. Kliknij „Szablon: Mikołajki” albo „Nowe okienko”.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function PopupEditor({
  initial,
  onSaved,
  onDeleted,
}: {
  initial: Draft;
  onSaved: (p: Popup) => void;
  onDeleted: () => void;
}) {
  const [d, setD] = React.useState<Draft>({ ...emptyDraft(), ...initial });
  const [saving, setSaving] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const [msg, setMsg] = React.useState<{ ok: boolean; text: string } | null>(null);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));

  async function uploadImage(file: File) {
    setUploading(true);
    const form = new FormData();
    form.append("file", file);
    form.append("device", "popup");
    const res = await fetch("/api/admin/banners/upload", { method: "POST", body: form });
    const j = await res.json().catch(() => ({}));
    setUploading(false);
    if (res.ok && j.url) set("image_url", j.url);
    else setMsg({ ok: false, text: j.error ?? "Błąd wgrywania zdjęcia" });
  }

  async function save() {
    if (!d.title.trim()) {
      setMsg({ ok: false, text: "Podaj tytuł okienka." });
      return;
    }
    setSaving(true);
    setMsg(null);
    const res = await fetch(d.id ? `/api/admin/popups/${d.id}` : "/api/admin/popups", {
      method: d.id ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(d),
    });
    const j = await res.json().catch(() => ({}));
    setSaving(false);
    if (res.ok && j.popup) {
      setMsg({ ok: true, text: "Zapisano okienko." });
      setD({ ...emptyDraft(), ...j.popup });
      onSaved(j.popup);
    } else {
      setMsg({ ok: false, text: j.error ?? "Błąd zapisu" });
    }
  }

  async function remove() {
    if (!d.id) {
      onDeleted();
      return;
    }
    if (!confirm(`Usunąć okienko „${d.title}”? Tego nie da się cofnąć.`)) return;
    const res = await fetch(`/api/admin/popups/${d.id}`, { method: "DELETE" });
    if (res.ok) onDeleted();
    else setMsg({ ok: false, text: "Nie udało się usunąć." });
  }

  const now = Date.now();
  const ended = d.ends_at && new Date(d.ends_at).getTime() <= now;
  const notYet = d.starts_at && new Date(d.starts_at).getTime() > now;

  return (
    <div className="rounded-2xl border border-border bg-card p-4 sm:p-6">
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <Switch
              checked={d.active}
              onChange={(v) => set("active", v)}
              label={d.active ? "Okienko włączone" : "Okienko wyłączone"}
            />
            {!d.id && (
              <span className="rounded-full bg-sky-500/15 px-3 py-1 text-xs font-medium text-sky-700">
                Nowe — kliknij „Zapisz”
              </span>
            )}
            {d.active && ended && (
              <span className="rounded-full bg-amber-500/15 px-3 py-1 text-xs font-medium text-amber-700">
                Zakończone — nie jest już widoczne
              </span>
            )}
            {d.active && notYet && (
              <span className="rounded-full bg-sky-500/15 px-3 py-1 text-xs font-medium text-sky-700">
                Zaplanowane — pokaże się od {new Date(d.starts_at!).toLocaleString("pl-PL")}
              </span>
            )}
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">Tytuł</label>
            <input
              className={inputCls}
              value={d.title}
              maxLength={120}
              placeholder="np. Mikołaj przyniósł Ci rabat!"
              onChange={(e) => set("title", e.target.value)}
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">Tekst</label>
            <textarea
              className={`${inputCls} min-h-[96px]`}
              value={d.text ?? ""}
              maxLength={1000}
              placeholder="np. Tylko dziś -20% na wszystko!"
              onChange={(e) => set("text", e.target.value)}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium">Kod do skopiowania (opcjonalnie)</label>
              <input
                className={`${inputCls} font-mono uppercase`}
                value={d.code ?? ""}
                maxLength={60}
                placeholder="np. MIKOLAJ26"
                onChange={(e) => set("code", e.target.value.toUpperCase())}
              />
              <p className="mt-1 text-xs text-muted-foreground">
                Kod musi istnieć w zakładce „Rabaty”, żeby działał w koszyku.
              </p>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Po ilu sekundach pokazać</label>
              <input
                type="number"
                min={0}
                max={120}
                className={inputCls}
                value={d.delay_seconds}
                onChange={(e) => set("delay_seconds", Number(e.target.value) || 0)}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium">Przycisk — napis (opcjonalnie)</label>
              <input
                className={inputCls}
                value={d.button_text ?? ""}
                maxLength={60}
                placeholder="np. Idę na zakupy"
                onChange={(e) => set("button_text", e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Przycisk — link</label>
              <input
                className={inputCls}
                value={d.button_link ?? ""}
                maxLength={300}
                placeholder="/sklep"
                onChange={(e) => set("button_link", e.target.value)}
              />
            </div>
          </div>

          {/* Grafika */}
          <div className="space-y-2">
            <label className="block text-sm font-medium">Grafika nad okienkiem</label>
            {d.image_url ? (
              <div className="relative inline-block rounded-xl border border-border bg-[repeating-conic-gradient(#e5e7eb_0_25%,#fff_0_50%)] bg-[length:16px_16px] p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={d.image_url} alt="" className="h-32 w-32 object-contain" />
                <button
                  type="button"
                  onClick={() => set("image_url", null)}
                  className="absolute right-1 top-1 rounded-full bg-black/60 p-1.5 text-white hover:bg-black/80"
                  aria-label="Usuń zdjęcie"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => set("decoration", "santa")}
                  className={`rounded-lg border px-3 py-2 text-sm ${
                    d.decoration === "santa" ? "border-primary bg-primary/10 font-medium" : "border-border"
                  }`}
                >
                  🎅 Mikołaj (wbudowany)
                </button>
                <button
                  type="button"
                  onClick={() => set("decoration", "none")}
                  className={`rounded-lg border px-3 py-2 text-sm ${
                    d.decoration === "none" ? "border-primary bg-primary/10 font-medium" : "border-border"
                  }`}
                >
                  Bez grafiki
                </button>
                <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-border px-3 py-2 text-sm text-muted-foreground hover:bg-muted">
                  {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                  {uploading ? "Wgrywanie…" : "Wgraj własne zdjęcie"}
                  <input
                    type="file"
                    accept="image/png,image/webp,image/gif,image/jpeg"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) uploadImage(f);
                      e.target.value = "";
                    }}
                  />
                </label>
              </div>
            )}
            <p className="text-xs text-muted-foreground">
              Najlepiej PNG z przezroczystym tłem — wtedy grafika „wystaje” nad okienko bez kwadratu.
            </p>
          </div>

          {/* Kolory */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium">Kolor tła</label>
              <div className="flex flex-wrap items-center gap-2">
                {BG_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => set("bg_color", c)}
                    className={`h-8 w-8 rounded-full ring-offset-2 ${d.bg_color === c ? "ring-2 ring-primary" : ""}`}
                    style={{ background: c }}
                    aria-label={c}
                  />
                ))}
                <input
                  type="color"
                  value={d.bg_color}
                  onChange={(e) => set("bg_color", e.target.value)}
                  className="h-8 w-10 cursor-pointer rounded border border-border"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Kolor tekstu</label>
              <div className="flex items-center gap-2">
                {["#ffffff", "#111827"].map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => set("text_color", c)}
                    className={`h-8 w-8 rounded-full border border-border ring-offset-2 ${
                      d.text_color === c ? "ring-2 ring-primary" : ""
                    }`}
                    style={{ background: c }}
                    aria-label={c}
                  />
                ))}
                <input
                  type="color"
                  value={d.text_color}
                  onChange={(e) => set("text_color", e.target.value)}
                  className="h-8 w-10 cursor-pointer rounded border border-border"
                />
              </div>
            </div>
          </div>

          {/* Kiedy i gdzie */}
          <div className="space-y-3 rounded-xl border border-border p-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-medium">Pokazuj od (puste = od razu)</label>
                <input
                  type="datetime-local"
                  className={inputCls}
                  value={toLocal(d.starts_at)}
                  onChange={(e) => set("starts_at", fromLocal(e.target.value))}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">Pokazuj do (puste = bez końca)</label>
                <input
                  type="datetime-local"
                  className={inputCls}
                  value={toLocal(d.ends_at)}
                  onChange={(e) => set("ends_at", fromLocal(e.target.value))}
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Gdzie pokazać</label>
              <select
                className={inputCls}
                value={d.pages}
                onChange={(e) => set("pages", e.target.value === "home" ? "home" : "all")}
              >
                <option value="all">Na wszystkich stronach sklepu</option>
                <option value="home">Tylko na stronie głównej</option>
              </select>
            </div>
          </div>

          {msg && (
            <p className={`text-sm ${msg.ok ? "text-emerald-600" : "text-destructive"}`}>{msg.text}</p>
          )}

          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={save} disabled={saving || uploading}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Zapisz okienko
            </Button>
            <Button type="button" variant="outline" onClick={remove}>
              <Trash2 className="h-4 w-4" />
              {d.id ? "Usuń" : "Anuluj"}
            </Button>
          </div>
        </div>

        {/* Podgląd na żywo */}
        <div>
          <p className="mb-2 text-sm font-medium">Podgląd</p>
          <div className="flex min-h-[420px] items-center justify-center rounded-2xl bg-neutral-800/90 p-4">
            <PopupCard
              popup={{
                ...d,
                title: d.title || "Tytuł okienka",
                code: d.code || null,
                text: d.text || null,
              }}
              onClose={() => {}}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
