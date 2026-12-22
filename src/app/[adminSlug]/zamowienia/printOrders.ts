"use client";

import { formatPrice } from "@/lib/utils";

export type PrintableItem = {
  label: string | null;
  product_id: string | null;
  quantity: number | null;
  amount_grosze: number | null;
};

export type PrintableOrder = {
  id: string;
  status: string;
  created_at: string;
  shipping_info: Record<string, unknown> | null;
  items: PrintableItem[];
  /** Kwota do zapłaty (jeśli nie podano — suma pozycji). */
  total_grosze?: number;
};

export const STATUS_LABELS: Record<string, string> = {
  PENDING: "Oczekujące",
  PAID: "Opłacone",
  IN_PRODUCTION: "W produkcji",
  SHIPPED: "Wysłane",
  DELIVERED: "Dostarczone",
  CANCELLED: "Anulowane",
};

function esc(v: unknown): string {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function str(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v : null;
}

const BASE_CSS = `
  @page { size: A4; margin: 14mm; }
  * { box-sizing: border-box; }
  body { font-family: -apple-system, "Segoe UI", Roboto, Arial, sans-serif; color: #111; margin: 0; font-size: 12px; }
  h1 { font-size: 20px; margin: 0 0 4px; }
  .muted { color: #6b7280; }
  table { width: 100%; border-collapse: collapse; }
  th { text-align: left; font-size: 10px; text-transform: uppercase; letter-spacing: .05em; color: #6b7280; padding: 6px 8px; border-bottom: 2px solid #e5e7eb; }
  td { padding: 6px 8px; border-bottom: 1px solid #e5e7eb; vertical-align: top; }
  tr { page-break-inside: avoid; break-inside: avoid; }
  thead { display: table-header-group; }
  tfoot { display: table-footer-group; }
  .right { text-align: right; }
  .mono { font-family: ui-monospace, Menlo, monospace; }
  .slip { page-break-after: always; break-after: page; }
  .slip:last-child { page-break-after: auto; break-after: auto; }
  .slip-head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #111; padding-bottom: 10px; margin-bottom: 16px; }
  .box { border: 1px solid #d1d5db; border-radius: 8px; padding: 12px 14px; margin-bottom: 14px; }
  .box h2 { font-size: 11px; text-transform: uppercase; letter-spacing: .06em; color: #6b7280; margin: 0 0 8px; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
  .big { font-size: 15px; font-weight: 700; }
  .total { font-size: 16px; font-weight: 700; }
  .note { border: 3px solid #dc2626; color: #dc2626; break-inside: avoid; page-break-inside: avoid; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .note h2 { color: #dc2626; font-weight: 700; }
  .note .big { white-space: pre-line; overflow-wrap: anywhere; }
`;

function printHtml(title: string, body: string) {
  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument;
  const win = iframe.contentWindow;
  if (!doc || !win) {
    iframe.remove();
    return;
  }
  doc.open();
  doc.write(
    `<!doctype html><html lang="pl"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${BASE_CSS}</style></head><body>${body}</body></html>`,
  );
  doc.close();

  const cleanup = () => setTimeout(() => iframe.remove(), 500);
  win.addEventListener("afterprint", cleanup);
  setTimeout(() => {
    win.focus();
    win.print();
    // Safari nie zawsze wywołuje afterprint
    setTimeout(cleanup, 60_000);
  }, 50);
}

function shortId(id: string) {
  return `#${id.slice(0, 8).toUpperCase()}`;
}

function itemsTotal(o: PrintableOrder) {
  return o.items.reduce((s, i) => s + (i.amount_grosze ?? 0), 0);
}

function slipHtml(o: PrintableOrder): string {
  const s = o.shipping_info ?? {};
  const name = str(s.fullName);
  const address = str(s.address);
  const zip = str(s.zip);
  const city = str(s.city);
  const country = str(s.country);
  const phone = str(s.phone);
  const email = str(s.email);
  const method = str(s.shippingMethodName) ?? str(s.methodName) ?? str(s.shippingMethod);
  const parcel = str(s.parcelCode);
  const note = str(s.note);
  const total = o.total_grosze ?? itemsTotal(o);

  const rows = o.items
    .map(
      (i) => `<tr>
        <td>${esc(i.label ?? i.product_id ?? "—")}</td>
        <td class="right">${i.quantity ?? 1}</td>
        <td class="right">${esc(formatPrice(i.amount_grosze ?? 0))}</td>
      </tr>`,
    )
    .join("");

  return `<section class="slip">
    <div class="slip-head">
      <div>
        <h1>Wredny Kubek — Zamówienie</h1>
        <div class="muted">${esc(new Date(o.created_at).toLocaleString("pl-PL"))}</div>
      </div>
      <div class="right">
        <div class="big mono">${esc(shortId(o.id))}</div>
        <div class="muted">${esc(STATUS_LABELS[o.status] ?? o.status)}</div>
      </div>
    </div>

    <div class="grid">
      <div class="box">
        <h2>Odbiorca</h2>
        <div class="big">${esc(name ?? "—")}</div>
        ${address ? `<div>${esc(address)}</div>` : ""}
        ${zip || city ? `<div>${esc([zip, city].filter(Boolean).join(" "))}</div>` : ""}
        ${country ? `<div>${esc(country)}</div>` : ""}
        ${phone ? `<div style="margin-top:6px">Tel.: ${esc(phone)}</div>` : ""}
        ${email ? `<div>E-mail: ${esc(email)}</div>` : ""}
      </div>
      <div class="box">
        <h2>Dostawa</h2>
        <div class="big">${esc(method ?? "—")}</div>
        ${parcel ? `<div style="margin-top:6px">Paczkomat: <span class="mono big">${esc(parcel)}</span></div>` : ""}
      </div>
    </div>

    ${note ? `<div class="box note"><h2>Uwagi klienta</h2><div class="big">${esc(note)}</div></div>` : ""}

    <div class="box">
      <h2>Produkty</h2>
      <table>
        <thead><tr><th>Produkt</th><th class="right">Ilość</th><th class="right">Cena</th></tr></thead>
        <tbody>${rows}</tbody>
        <tfoot><tr><td colspan="2" class="right"><strong>Razem:</strong></td><td class="right total">${esc(formatPrice(total))}</td></tr></tfoot>
      </table>
    </div>
  </section>`;
}

/** Każde zamówienie na osobnej stronie (lub jedno zamówienie). */
export function printOrderSlips(orders: PrintableOrder[]) {
  if (!orders.length) return;
  const title =
    orders.length === 1 ? `Zamówienie ${shortId(orders[0].id)}` : `Zamówienia (${orders.length})`;
  printHtml(title, orders.map(slipHtml).join(""));
}

/** Zbiorcza tabela zamówień. */
export function printOrdersTable(
  orders: PrintableOrder[],
  meta: { subtitle: string; revenueGr: number },
) {
  const rows = orders
    .map((o) => {
      const s = o.shipping_info ?? {};
      const address = str(s.address);
      const product = o.items
        .map((i) => `${esc(i.label ?? i.product_id ?? "—")} ×${i.quantity ?? 1}`)
        .join("<br>");
      return `<tr>
        <td class="mono">${esc(shortId(o.id))}</td>
        <td>${product}</td>
        <td>${esc(str(s.fullName) ?? "—")}</td>
        <td>${address ? esc(`${address}, ${str(s.zip) ?? ""} ${str(s.city) ?? ""}`) : "—"}</td>
        <td>${esc(str(s.phone) ?? "—")}</td>
        <td>${esc(new Date(o.created_at).toLocaleDateString("pl-PL"))}</td>
        <td>${esc(STATUS_LABELS[o.status] ?? o.status)}</td>
        <td class="right"><strong>${esc(formatPrice(o.total_grosze ?? itemsTotal(o)))}</strong></td>
      </tr>`;
    })
    .join("");

  printHtml(
    "Zamówienia",
    `<div style="display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:12px">
      <div><h1>Wredny Kubek — Zamówienia</h1><div class="muted">${esc(meta.subtitle)}</div></div>
      <div class="muted">Liczba: ${orders.length} zam.</div>
    </div>
    <table style="font-size:11px">
      <thead><tr><th>ID</th><th>Produkt</th><th>Klient</th><th>Adres</th><th>Tel.</th><th>Data</th><th>Status</th><th class="right">Kwota</th></tr></thead>
      <tbody>${rows}</tbody>
      <tfoot><tr><td colspan="7" class="right"><strong>Łączny przychód (opłacone):</strong></td><td class="right"><strong>${esc(formatPrice(meta.revenueGr))}</strong></td></tr></tfoot>
    </table>`,
  );
}
