// Masowe generowanie treści SEO kategorii (Gemini) — ta sama logika co
// przycisk „Wygeneruj opis SEO (AI)” w panelu.
//
//   node scripts/generate-category-seo.mjs out.json slug1 slug2 ...   → szkic do pliku
//   node scripts/generate-category-seo.mjs --apply out.json           → zapis do bazy
//
// Wymaga .env.local: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, GEMINI_API_KEY.
import { readFileSync, writeFileSync } from "node:fs";
import { generateCategorySeo } from "../src/lib/categorySeoGen.ts";

const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split("\n")
    .map((l) => l.match(/^([A-Z0-9_]+)=(.*)$/))
    .filter(Boolean)
    .map((m) => [m[1], m[2].trim().replace(/^"|"$/g, "")]),
);
const URL_ = env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = env.SUPABASE_SERVICE_ROLE_KEY;
const H = { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" };
const rest = (path, init) => fetch(`${URL_}/rest/v1/${path}`, { headers: H, ...init }).then(async (r) => {
  if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
  const t = await r.text();
  return t ? JSON.parse(t) : null;
});

const args = process.argv.slice(2);
if (args[0] === "--apply") {
  const drafts = JSON.parse(readFileSync(args[1], "utf8"));
  for (const [slug, s] of Object.entries(drafts)) {
    await rest(`categories?slug=eq.${slug}`, {
      method: "PATCH",
      headers: { ...H, Prefer: "return=minimal" },
      body: JSON.stringify({
        seo_h1: s.seoH1, meta_title: s.metaTitle, meta_description: s.metaDescription,
        description: s.description, long_description: s.longDescription, faq: s.faq,
      }),
    }).catch((e) => { throw new Error(`${slug}: ${e.message}`); });
    console.log("zapisano", slug);
  }
  process.exit(0);
}

const [out, ...slugs] = args;
const cats = await rest("categories?select=slug,name,is_adult&is_visible=neq.false&order=sort_order");
const others = cats.filter((c) => !c.is_adult && !/18|wulgar|doros/i.test(c.slug + c.name)).map(({ slug, name }) => ({ slug, name }));
const drafts = {};
for (const slug of slugs) {
  const cat = cats.find((c) => c.slug === slug);
  if (!cat) { console.log("brak kategorii", slug); continue; }
  const products = await rest(
    `shop_products?select=title,price_grosze,sale_price_grosze&is_published=eq.true&or=(category.eq.${slug},categories.cs.%7B${slug}%7D)&order=created_at.desc`,
  );
  drafts[slug] = await generateCategorySeo({
    apiKey: env.GEMINI_API_KEY,
    name: cat.name,
    slug,
    products: products.map((p) => ({ title: p.title, priceGrosze: p.sale_price_grosze ?? p.price_grosze ?? 0 })),
    otherCategories: others,
  });
  console.log("ok", slug, products.length, "produktów");
  writeFileSync(out, JSON.stringify(drafts, null, 2));
}
