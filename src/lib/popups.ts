/** Wyskakujące okienko ustawiane w panelu (tabela popups). */
export type Popup = {
  id: string;
  title: string;
  text: string | null;
  code: string | null;
  image_url: string | null;
  /** Wbudowana grafika, gdy nie ma zdjęcia: brak lub Mikołaj. */
  decoration: "none" | "santa";
  bg_color: string;
  text_color: string;
  button_text: string | null;
  button_link: string | null;
  delay_seconds: number;
  /** Gdzie pokazać: na wszystkich stronach sklepu albo tylko na głównej. */
  pages: "all" | "home";
  starts_at: string | null;
  ends_at: string | null;
  active: boolean;
  sort_order: number;
  created_at: string;
};

const HEX = /^#[0-9a-fA-F]{6}$/;
const iso = (v: unknown) => (v ? new Date(String(v)).toISOString() : null);
const txt = (v: unknown, max: number) => {
  const s = String(v ?? "").trim().slice(0, max);
  return s || null;
};

/** Bezpieczny rekord popups z danych formularza. */
export function popupRow(b: Record<string, unknown>) {
  const delay = Math.round(Number(b.delay_seconds));
  return {
    title: String(b.title ?? "").trim().slice(0, 120),
    text: txt(b.text, 1000),
    code: txt(b.code, 60)?.toUpperCase() ?? null,
    image_url: txt(b.image_url, 1000),
    decoration: b.decoration === "santa" ? "santa" : "none",
    bg_color: HEX.test(String(b.bg_color)) ? String(b.bg_color) : "#b91c1c",
    text_color: HEX.test(String(b.text_color)) ? String(b.text_color) : "#ffffff",
    button_text: txt(b.button_text, 60),
    button_link: txt(b.button_link, 300),
    delay_seconds: Number.isFinite(delay) ? Math.min(120, Math.max(0, delay)) : 12,
    pages: b.pages === "home" ? "home" : "all",
    starts_at: iso(b.starts_at),
    ends_at: iso(b.ends_at),
    active: Boolean(b.active),
    sort_order: Number.isFinite(Number(b.sort_order)) ? Number(b.sort_order) : 0,
  };
}

/** Okienko widoczne: włączone, już się zaczęło i jeszcze się nie skończyło. */
export function isPopupLive(p: Popup, now = Date.now()): boolean {
  if (!p.active) return false;
  if (p.starts_at && new Date(p.starts_at).getTime() > now) return false;
  if (p.ends_at && new Date(p.ends_at).getTime() <= now) return false;
  return true;
}
