"use client";

import * as React from "react";
import { Check, Copy, ImageOff, Mail, Tag, X } from "lucide-react";
import { Button } from "@/components/ui/button";

type Shipping = {
  fullName?: string;
  email?: string;
  phone?: string;
  address?: string;
  city?: string;
  zip?: string;
  shippingMethod?: string;
  shippingMethodName?: string;
  parcelCode?: string;
  note?: string;
  shippingCarrier?: string | null;
};

export function OrderShippingActions({
  shipping,
  orderId,
  status,
}: {
  shipping: Shipping | null;
  orderId: string;
  status: string;
}) {
  const [open, setOpen] = React.useState(false);
  const [emailDialogOpen, setEmailDialogOpen] = React.useState(false);
  const [sendingEmail, setSendingEmail] = React.useState(false);
  const [emailSent, setEmailSent] = React.useState(false);
  const [trackingNumber, setTrackingNumber] = React.useState("");

  async function sendShippingEmail() {
    if (!trackingNumber.trim()) {
      alert("Wpisz numer przesyłki.");
      return;
    }
    setSendingEmail(true);
    try {
      const res = await fetch("/api/orders/send-shipping-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId,
          trackingNumber: trackingNumber.trim(),
        }),
      });

      const body = await res.json().catch(() => ({}));
      if (res.ok) {
        setEmailSent(true);
        setEmailDialogOpen(false);
        setTrackingNumber("");
        setTimeout(() => setEmailSent(false), 3000);
      } else {
        console.error("[send-shipping-email] Response:", body);
        const msg = body?.error ?? "Nieznany błąd";
        const hint = body?.hint ? `\n\n💡 ${body.hint}` : "";
        alert(`Nie udało się wysłać emaila:\n\n${msg}${hint}`);
      }
    } catch (error) {
      console.error("Error sending email:", error);
      alert("Błąd wysyłania emaila.");
    } finally {
      setSendingEmail(false);
    }
  }

  const isShipped = status === "SHIPPED" || status === "DELIVERED";

  return (
    <div className="flex flex-wrap gap-2">
      <Button
        size="sm"
        variant="outline"
        onClick={() => setOpen(true)}
        disabled={!shipping}
      >
        <Tag className="h-3 w-3" />
        Pokaż etykietę
      </Button>

      {isShipped && (
        <Button
          size="sm"
          variant="outline"
          onClick={() => setEmailDialogOpen(true)}
          disabled={sendingEmail || emailSent}
          className={emailSent ? "border-emerald-500 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20" : ""}
        >
          {emailSent ? (
            <>
              <Check className="h-3 w-3" />
              Email wysłany
            </>
          ) : (
            <>
              <Mail className="h-3 w-3" />
              Wyślij email o wysyłce
            </>
          )}
        </Button>
      )}

      {emailDialogOpen && (
        <ShippingEmailDialog
          trackingNumber={trackingNumber}
          onChange={setTrackingNumber}
          onSend={sendShippingEmail}
          onClose={() => {
            if (!sendingEmail) {
              setEmailDialogOpen(false);
              setTrackingNumber("");
            }
          }}
          sending={sendingEmail}
        />
      )}

      {open && (
        <LabelDialog
          shipping={shipping ?? {}}
          orderId={orderId}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  );
}

function ShippingEmailDialog({
  trackingNumber,
  onChange,
  onSend,
  onClose,
  sending,
}: {
  trackingNumber: string;
  onChange: (v: string) => void;
  onSend: () => void;
  onClose: () => void;
  sending: boolean;
}) {
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !sending) onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose, sending]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between border-b border-border px-5 py-3">
          <h2 className="text-base font-semibold">Wyślij email o wysyłce</h2>
          <button
            onClick={onClose}
            disabled={sending}
            aria-label="Zamknij"
            className="rounded-full p-1.5 text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSend();
          }}
          className="space-y-4 px-5 py-4"
        >
          <div>
            <label
              htmlFor="tracking-number"
              className="mb-1.5 block text-sm font-medium"
            >
              Numer przesyłki / list przewozowy
            </label>
            <input
              id="tracking-number"
              type="text"
              value={trackingNumber}
              onChange={(e) => onChange(e.target.value)}
              placeholder="np. 6800123456789"
              autoFocus
              disabled={sending}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:opacity-50"
            />
            <p className="mt-1.5 text-xs text-muted-foreground">
              Numer pojawi się w mailu do klienta wraz z linkiem do śledzenia
              na epaka.pl.
            </p>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              disabled={sending}
            >
              Anuluj
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={sending || !trackingNumber.trim()}
            >
              <Mail className="h-3 w-3" />
              {sending ? "Wysyłanie..." : "Wyślij email"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

function LabelDialog({
  shipping,
  orderId,
  onClose,
}: {
  shipping: Shipping;
  orderId: string;
  onClose: () => void;
}) {
  // ESC zamyka.
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const fields: {
    label: string;
    value: string | undefined;
    highlight?: boolean;
  }[] = [
    { label: "Imię i nazwisko", value: shipping.fullName },
    { label: "E-mail", value: shipping.email },
    { label: "Telefon", value: shipping.phone },
    { label: "Adres", value: shipping.address },
    {
      label: "Miasto",
      value:
        shipping.city && shipping.zip
          ? `${shipping.zip} ${shipping.city}`
          : shipping.city,
    },
    { label: "Kod paczkomatu", value: shipping.parcelCode },
    { label: "Sposób dostawy", value: shipping.shippingMethodName },
    { label: "Uwagi", value: shipping.note?.trim(), highlight: true },
    { label: "Nr zamówienia", value: orderId },
  ].filter((f) => Boolean(f.value));

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between border-b border-border px-5 py-3">
          <h2 className="text-base font-semibold">Etykieta wysyłkowa</h2>
          <button
            onClick={onClose}
            aria-label="Zamknij"
            className="rounded-full p-1.5 text-muted-foreground transition hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </header>
        <div className="max-h-[70vh] space-y-2 overflow-y-auto px-5 py-4">
          {fields.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-muted/40 p-6 text-center text-sm text-muted-foreground">
              <ImageOff className="mx-auto mb-2 h-6 w-6" />
              Brak danych wysyłkowych dla tego zamówienia.
            </div>
          ) : (
            fields.map((f) => (
              <CopyRow
                key={f.label}
                label={f.label}
                value={f.value as string}
                highlight={f.highlight}
                multiline={f.highlight}
              />
            ))
          )}
          <CopyRow
            label="Wszystko (do wklejenia)"
            value={fields.map((f) => `${f.label}: ${f.value}`).join("\n")}
            multiline
          />
        </div>
      </div>
    </div>
  );
}

function CopyRow({
  label,
  value,
  multiline,
  highlight,
}: {
  label: string;
  value: string;
  multiline?: boolean;
  /** Czerwona ramka i tekst — np. uwagi klienta, których nie wolno przeoczyć. */
  highlight?: boolean;
}) {
  const [copied, setCopied] = React.useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // fallback
      const ta = document.createElement("textarea");
      ta.value = value;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  }

  return (
    <div
      className={`rounded-xl p-3 ${
        highlight
          ? "border-2 border-red-600 bg-red-500/10 text-red-600 dark:border-red-500 dark:text-red-400"
          : "border border-border bg-background"
      }`}
    >
      <p
        className={`text-[11px] uppercase tracking-wider ${
          highlight ? "font-bold" : "font-semibold text-muted-foreground"
        }`}
      >
        {label}
      </p>
      <div className="mt-1 flex items-start gap-2">
        <p
          className={`flex-1 break-words text-sm ${
            highlight ? "font-bold" : "font-medium"
          } ${multiline ? "whitespace-pre-line" : ""}`}
        >
          {value}
        </p>
        <button
          onClick={copy}
          aria-label={`Skopiuj ${label}`}
          className={`shrink-0 rounded-lg border px-2 py-1 text-xs font-medium transition ${
            copied
              ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-700"
              : "border-border hover:border-primary hover:bg-primary/5 hover:text-primary"
          }`}
        >
          {copied ? (
            <span className="inline-flex items-center gap-1">
              <Check className="h-3 w-3" />
              Skopiowano
            </span>
          ) : (
            <span className="inline-flex items-center gap-1">
              <Copy className="h-3 w-3" />
              Kopiuj
            </span>
          )}
        </button>
      </div>
    </div>
  );
}

export function OrderThumbnail({
  src,
  alt,
}: {
  src: string | null;
  alt: string;
}) {
  return (
    <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-border bg-muted">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt} className="h-full w-full object-cover" />
      ) : (
        <div className="grid h-full w-full place-items-center text-muted-foreground">
          <ImageOff className="h-4 w-4" />
        </div>
      )}
    </div>
  );
}
