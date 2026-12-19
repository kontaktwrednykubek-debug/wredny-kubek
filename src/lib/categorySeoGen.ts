/**
 * Generator treści SEO kategorii (Gemini): H1, meta title, meta description,
 * krótki opis, długi opis (Markdown) i FAQ — na podstawie nazwy kategorii
 * i jej prawdziwych produktów. Bez aliasów importu: używa go też
 * scripts/generate-category-seo.mjs.
 */

export type SeoProduct = { title: string; priceGrosze: number };
export type SeoCategoryRef = { slug: string; name: string };

export type CategorySeo = {
  seoH1: string;
  metaTitle: string;
  metaDescription: string;
  description: string;
  longDescription: string;
  faq: string;
};

const MODEL = "gemini-2.5-flash";

const SYSTEM = `Jesteś copywriterem SEO polskiego sklepu internetowego „Wredny Kubek” (wrednykubek.pl) — kubki z charakterem: wredne i zabawne napisy, motywy z filmów i seriali, kubki magiczne, prezenty. Styl marki: lekki, z humorem, z dystansem, bezpośredni (zwracasz się do klienta per „Ty”), ale tekst ma być naturalny i pomocny, nie wulgarny.

Zasady:
- Pisz wyłącznie po polsku, poprawną polszczyzną.
- Fakty o produktach bierz TYLKO z podanej listy produktów (nazwy, motywy, ceny). Nie wymyślaj pojemności, materiału, mycia w zmywarce, czasu i kosztów wysyłki, rabatów ani gwarancji.
- Główna fraza to „kubek <temat>” / „kubki <temat>” — użyj jej naturalnie w H1, meta title, meta description, pierwszym akapicie i kilku nagłówkach. Bez upychania słów kluczowych.
- Długi opis w Markdown: 700–900 słów (minimum 5000 znaków). Zacznij od 2 akapitów wstępu BEZ nagłówka, potem 5–6 sekcji „## ...”, każda z 2–3 akapitami po 3–5 zdań. Jedna z sekcji to „## Dlaczego warto wybrać kubek …?” z listą 5 punktów „* **Punkt** – wyjaśnienie”. Pogrubienia **...** oszczędnie (fraza główna 1–2 razy).
- Wymień z nazwy kilka konkretnych wzorów z listy produktów i nawiąż do bohaterów/motywów, których dotyczą.
- Dbaj o poprawną odmianę i składnię: „nasze kubki Zmierzch”, „kubek z motywem…”, nigdy „nasze kubek”. Mów „kubek/kubki” — nigdy „naczynie”, „naczynia”, „ceramika”.
- Nie obiecuj jakości wykonania, trwałości, odporności nadruku ani niczego, czego nie ma w danych — punkty listy opieraj na motywach, humorze, prezencie i klimacie. Nie zaczynaj zdań od „Kategoria ta”.
- W długim opisie umieść 2–3 linki wewnętrzne do pasujących kategorii z podanej listy, w formacie [tekst linku](/sklep/kategoria/slug), wplecione w zdanie. Nie linkuj do bieżącej kategorii ani do kategorii spoza listy.
- Zakończ długi opis zachętą do zakupu i osobnym wierszem: **Wredny Kubek – bo zwykły kubek to zdecydowanie za mało!**
- FAQ: 4–5 pytań, które klient realnie wpisałby w Google lub zadał asystentowi AI. Odpowiedzi 1–3 zdania, konkretne, oparte na liście produktów. Format: blok = pierwsza linia pytanie, druga linia odpowiedź; bloki oddzielone pustą linią, bez przedrostków typu „Q:”, „A:”, „P:”, „O:”. Ceny podawaj jako „od około X zł” i dodaj, że aktualna cena jest przy produkcie.
- Gdy lista produktów jest pusta, pisz ogólnie o temacie kategorii, bez wymieniania konkretnych wzorów i cen.`;

const PROOF = `Jesteś korektorem i redaktorem SEO polskiego sklepu „Wredny Kubek”. Dostajesz JSON z treściami kategorii. Zwróć ten sam JSON (te same pola) po korekcie:
- popraw literówki, odmianę i składnię (np. „nasze kubek” → „nasze kubki”, brakujące „niż”),
- zamień słowa „naczynie/naczynia/ceramika” na „kubek/kubki” albo przeredaguj zdanie,
- usuń zdania, punkty listy i pytania FAQ obiecujące jakość wykonania, trwałość nadruku, mycie w zmywarce, pojemność, dostawę, terminy, rabaty lub gwarancje — zastąp je czymś opartym na motywach, humorze i pomyśle na prezent,
- nie cytuj wulgaryzmów z nazw produktów w FAQ, meta title i meta description,
- seoH1 ma być naturalną nazwą kategorii z frazą główną (np. „Kubki świąteczne i bombki”, nie „Kubki Boże Narodzenie Bombki i Kubki”); jeśli kategoria nie zawiera kubków (np. naklejki), nazwij właściwy produkt,
- FAQ musi mieć 4–5 bloków (pytanie w 1. linii, odpowiedź w 2., bloki oddzielone pustą linią) — dopisz brakujące na podstawie listy produktów,
- długi opis musi zawierać 2–3 linki Markdown [tekst](/sklep/kategoria/slug) — zachowaj istniejące; brakujące dodaj tylko z listy dozwolonych kategorii,
- zachowaj formatowanie Markdown, długość i styl; nie skracaj tekstu.`;

const SCHEMA = {
  type: "OBJECT",
  properties: {
    seoH1: { type: "STRING" },
    metaTitle: { type: "STRING" },
    metaDescription: { type: "STRING" },
    description: { type: "STRING" },
    longDescription: { type: "STRING" },
    faq: { type: "STRING" },
  },
  required: ["seoH1", "metaTitle", "metaDescription", "description", "longDescription", "faq"],
};

async function callGemini(apiKey: string, system: string, user: string): Promise<CategorySeo> {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: user }] }],
        generationConfig: {
          temperature: 0.6,
          maxOutputTokens: 16384,
          thinkingConfig: { thinkingBudget: 2048 },
          responseMimeType: "application/json",
          responseSchema: SCHEMA,
        },
      }),
    },
  );
  if (!res.ok) throw new Error(`Gemini: ${res.status} ${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  const text: string | undefined = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error("Gemini: pusta odpowiedź");
  return JSON.parse(text) as CategorySeo;
}

function formatPrice(gr: number): string {
  const zl = gr / 100;
  return `${Number.isInteger(zl) ? zl : zl.toFixed(2).replace(".", ",")} zł`;
}

export async function generateCategorySeo(opts: {
  apiKey: string;
  name: string;
  slug: string;
  products: SeoProduct[];
  otherCategories: SeoCategoryRef[];
  notes?: string;
}): Promise<CategorySeo> {
  const productLines = opts.products.length
    ? opts.products.slice(0, 40).map((p) => `- ${p.title.trim()} — ${formatPrice(p.priceGrosze)}`).join("\n")
    : "(brak produktów)";
  const catLines = opts.otherCategories
    .filter((c) => c.slug !== opts.slug)
    .map((c) => `- ${c.name} → /sklep/kategoria/${c.slug}`)
    .join("\n");

  const user = `Kategoria: ${opts.name}
Adres: /sklep/kategoria/${opts.slug}
${opts.notes ? `Uwagi właściciela sklepu: ${opts.notes}\n` : ""}
Produkty w kategorii:
${productLines}

Inne kategorie sklepu (do linków wewnętrznych):
${catLines}

Zwróć JSON z polami:
- seoH1: nagłówek H1, np. „Kubki Pamiętniki Wampirów” (bez nazwy sklepu)
- metaTitle: 50–65 znaków, kończy się „| Wredny Kubek”
- metaDescription: 130–155 znaków, z frazą główną i wezwaniem do działania
- description: jedno zdanie (max 150 znaków) wyświetlane nad produktami
- longDescription: długi opis w Markdown według zasad
- faq: FAQ w opisanym formacie tekstowym`;

  const draft = await callGemini(opts.apiKey, SYSTEM, user);
  // Drugi przebieg: korekta językowa i usunięcie niedozwolonych twierdzeń.
  const out = await callGemini(
    opts.apiKey,
    PROOF,
    `Kategoria: ${opts.name}\n\nProdukty w kategorii:\n${productLines}\n\nKategorie dozwolone w linkach:\n${catLines}\n\nTekst do korekty (JSON):\n${JSON.stringify(draft)}`,
  ).catch(() => draft);

  // Korekta czasem skleja akapity i gubi nagłówki — wtedy zostaje opis ze szkicu.
  const headings = (t: string) => (t.match(/^## /gm) ?? []).length;
  if (headings(out.longDescription ?? "") < Math.min(3, headings(draft.longDescription))) {
    out.longDescription = draft.longDescription;
  }

  // Twarde limity pól (takie jak w panelu i API).
  const cut = (s: string, n: number) => (s ?? "").trim().slice(0, n);
  return {
    seoH1: cut(out.seoH1, 120),
    metaTitle: cut(out.metaTitle, 70),
    metaDescription: cut(out.metaDescription, 160),
    description: cut(out.description, 500),
    longDescription: cut(out.longDescription, 10000),
    faq: cut(out.faq, 10000),
  };
}
