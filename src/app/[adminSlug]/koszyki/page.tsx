import { BellRing, Coins, Mail, ShoppingCart } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { formatPrice } from "@/lib/utils";
import { REMIND_EVERY_DAYS, REMIND_FIRST_AFTER_HOURS, REMIND_MAX_COUNT, remindersSent, type SavedCartItem } from "@/lib/cart/savedCarts";

export const metadata = { title: "Koszyki" };
export const dynamic = "force-dynamic";

type Row = {
  id: string;
  email: string;
  user_id: string | null;
  items: SavedCartItem[];
  item_count: number;
  total_grosze: number;
  consent: boolean;
  reminded_at: string | null;
  updated_at: string;
};

function ago(iso: string) {
  const h = Math.floor((Date.now() - Date.parse(iso)) / 3600_000);
  if (h < 1) return "przed chwilą";
  if (h < 24) return `${h} godz. temu`;
  const d = Math.floor(h / 24);
  return `${d} ${d === 1 ? "dzień" : "dni"} temu`;
}

/** Porzucone koszyki: zalogowani klienci i goście ze zgodą na przypomnienie. */
export default async function KoszykiPage() {
  // Dostęp do panelu sprawdza middleware (rola ADMIN); tabela tylko dla service role.
  const { data, error } = await createSupabaseServiceClient()
    .from("saved_carts")
    .select("id, email, user_id, items, item_count, total_grosze, consent, reminded_at, updated_at")
    .gt("item_count", 0)
    .order("updated_at", { ascending: false })
    .limit(300);

  if (error) {
    return (
      <div className="rounded-2xl border border-destructive/40 bg-destructive/5 p-6 text-sm">
        Brak tabeli koszyków — uruchom migrację <code>0038_saved_carts.sql</code> w Supabase.
        <p className="mt-1 text-muted-foreground">{error.message}</p>
      </div>
    );
  }

  const rows = (data ?? []) as Row[];
  const total = rows.reduce((s, r) => s + r.total_grosze, 0);
  const reminded = rows.filter((r) => r.reminded_at).length;

  const stats = [
    { label: "Osób z produktami w koszyku", value: String(rows.length), icon: <ShoppingCart className="h-4 w-4" /> },
    { label: "Wartość koszyków", value: formatPrice(total), icon: <Coins className="h-4 w-4" /> },
    { label: "Czeka na przypomnienie", value: String(rows.filter((r) => r.consent && !r.reminded_at).length), icon: <BellRing className="h-4 w-4" /> },
    { label: "Przypomnienia wysłane", value: String(reminded), icon: <Mail className="h-4 w-4" /> },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Porzucone koszyki</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Koszyki zalogowanych klientów i gości, którzy wpisali e-mail w formularzu zamówienia, ale nie zapłacili.
          Przypomnienia mailem idą automatycznie (codziennie o 17:00): pierwsze po {REMIND_FIRST_AFTER_HOURS} godz. bez
          zmian w koszyku, kolejne co {REMIND_EVERY_DAYS} dni — razem {REMIND_MAX_COUNT}. Potem koszyk usuwa się z bazy.
          W mailu tylko produkty, które nadal są dostępne, z aktualną ceną. Po zakupie koszyk znika z listy. Gość, który nie doszedł do formularza i nie jest
          zalogowany, nie jest widoczny (jego koszyk jest tylko w przeglądarce).
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label}>
            <CardContent className="p-4">
              <p className="flex items-center gap-2 text-xs text-muted-foreground">
                {s.icon}
                {s.label}
              </p>
              <p className="mt-1 text-2xl font-bold">{s.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {rows.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
          Na razie nikt nie ma zapisanego koszyka.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Klient</th>
                <th className="px-4 py-3">Produkty</th>
                <th className="px-4 py-3 text-right">Wartość</th>
                <th className="px-4 py-3">Ostatnia zmiana</th>
                <th className="px-4 py-3">Przypomnienie</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => (
                <tr key={r.id} className="align-top">
                  <td className="px-4 py-3">
                    <p className="font-medium">{r.email}</p>
                    <p className="text-xs text-muted-foreground">{r.user_id ? "konto" : "gość"}</p>
                  </td>
                  <td className="px-4 py-3">
                    <ul className="space-y-0.5">
                      {r.items.map((it, i) => (
                        <li key={i}>
                          {it.quantity}× {it.label}
                        </li>
                      ))}
                    </ul>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-semibold">{formatPrice(r.total_grosze)}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{ago(r.updated_at)}</td>
                  <td className="whitespace-nowrap px-4 py-3">
                    {r.reminded_at ? (
                      <span className="text-emerald-600">
                        {remindersSent(r.updated_at, r.reminded_at)}/{REMIND_MAX_COUNT}, ostatnie {ago(r.reminded_at)}
                      </span>
                    ) : r.consent ? (
                      <span className="text-primary">czeka</span>
                    ) : (
                      <span className="text-muted-foreground">wypisał się</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
