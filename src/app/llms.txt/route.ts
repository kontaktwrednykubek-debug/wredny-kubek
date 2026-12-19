import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAdultCategorySlugs } from "@/lib/adult";
import { stripMarkdown } from "@/lib/categorySeo";

/**
 * /llms.txt — skrót sklepu dla wyszukiwarek i asystentów AI (ChatGPT,
 * Perplexity, Claude, Gemini): czym jest Wredny Kubek i jakie ma kategorie.
 * Kategorie 18+ i ukryte są pomijane.
 */
const BASE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://wrednykubek.pl").replace(/\/$/, "");

export const revalidate = 3600;

export async function GET() {
  const supabase = createSupabaseServerClient();
  const [{ data }, adult] = await Promise.all([
    supabase.from("categories").select("*").neq("is_visible", false).order("sort_order", { ascending: true }),
    getAdultCategorySlugs(supabase),
  ]);

  const cats = ((data ?? []) as Record<string, string | null>[]).filter((c) => c.slug && !adult.has(c.slug));

  const oneLine = (s: string) => stripMarkdown(s).replace(/\s+/g, " ").trim();
  const catLines = cats.map((c) => {
    const name = c.seo_h1?.trim() || c.name || c.slug;
    const desc = c.meta_description || c.description || "";
    return `- [${name}](${BASE_URL}/sklep/kategoria/${c.slug})${desc ? `: ${oneLine(desc)}` : ""}`;
  });

  const body = `# Wredny Kubek

> Polski sklep internetowy z kubkami z charakterem: kubki z zabawnymi i wrednymi napisami, kubki inspirowane filmami i serialami (np. Pamiętniki Wampirów, Zmierzch, Harry Potter), kubki magiczne zmieniające grafikę pod wpływem ciepła, kubki personalizowane i pomysły na prezent.

## Kategorie

${catLines.join("\n")}

## Strony

- [Sklep – wszystkie produkty](${BASE_URL}/sklep)
- [Nowości](${BASE_URL}/nowosci)
- [Promocje](${BASE_URL}/promocje)
- [Opinie klientów](${BASE_URL}/opinie)
- [Kontakt](${BASE_URL}/kontakt)
- [Regulamin](${BASE_URL}/regulamin)
`;

  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
