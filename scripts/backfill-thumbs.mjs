// Jednorazowo: miniatury (.thumb.webp) dla istniejących zdjęć produktów
// + długi cache (1 rok) dla wszystkich plików w buckecie shop-products.
//
// Użycie:  node scripts/backfill-thumbs.mjs          (tylko podgląd)
//          node scripts/backfill-thumbs.mjs --apply  (wykonaj)
import fs from "node:fs";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";

const env = Object.fromEntries(
  fs
    .readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split("\n")
    .map((l) => l.match(/^([A-Z0-9_]+)=(.*)$/))
    .filter(Boolean)
    .map((m) => [m[1], m[2].replace(/^"|"$/g, "")]),
);

const APPLY = process.argv.includes("--apply");
const BUCKET = "shop-products";
const CACHE = "31536000";
const THUMB_WIDTH = 500;
const THUMB_QUALITY = 75;
const UUID_DIR = /^[0-9a-f-]{36}$/;
const IMG = /\.(webp|jpe?g|png|gif|avif)$/i;

const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

async function listAll(prefix = "") {
  const out = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await supabase.storage
      .from(BUCKET)
      .list(prefix, { limit: 1000, offset });
    if (error) throw error;
    for (const e of data) {
      const path = prefix ? `${prefix}/${e.name}` : e.name;
      if (e.id === null) out.push(...(await listAll(path)));
      else out.push({ path, mime: e.metadata?.mimetype, cache: e.metadata?.cacheControl });
    }
    if (data.length < 1000) break;
  }
  return out;
}

const files = await listAll();
const existing = new Set(files.map((f) => f.path));
const originals = files.filter((f) => !f.path.endsWith(".thumb.webp"));
const needThumb = originals.filter(
  (f) =>
    UUID_DIR.test(f.path.split("/")[0]) &&
    IMG.test(f.path) &&
    !existing.has(f.path.replace(/\.[a-z0-9]+$/i, ".thumb.webp")),
);
const needCache = files.filter((f) => f.cache !== `max-age=${CACHE}`);

console.log(`Plików: ${files.length}, brak miniatury: ${needThumb.length}, do poprawy cache: ${needCache.length}`);
if (!APPLY) process.exit(0);

let ok = 0;
let fail = 0;
const thumbSet = new Set(needThumb.map((f) => f.path));
const work = Array.from(new Set([...needThumb, ...needCache].map((f) => f.path)));
const mimeOf = new Map(files.map((f) => [f.path, f.mime]));

for (const path of work) {
  try {
    const { data, error } = await supabase.storage.from(BUCKET).download(path);
    if (error) throw error;
    const buf = Buffer.from(await data.arrayBuffer());
    const contentType = mimeOf.get(path) || data.type || "application/octet-stream";

    if (thumbSet.has(path)) {
      const thumb = await sharp(buf)
        .rotate()
        .resize({ width: THUMB_WIDTH, withoutEnlargement: true })
        .webp({ quality: THUMB_QUALITY, effort: 4 })
        .toBuffer();
      const { error: e1 } = await supabase.storage
        .from(BUCKET)
        .upload(path.replace(/\.[a-z0-9]+$/i, ".thumb.webp"), thumb, {
          contentType: "image/webp",
          cacheControl: CACHE,
          upsert: true,
        });
      if (e1) throw e1;
    }

    // Ten sam plik, tylko z długim cache.
    const { error: e2 } = await supabase.storage
      .from(BUCKET)
      .upload(path, buf, { contentType, cacheControl: CACHE, upsert: true });
    if (e2) throw e2;
    ok++;
    if (ok % 25 === 0) console.log(`…${ok}/${work.length}`);
  } catch (err) {
    fail++;
    console.error(`BŁĄD ${path}:`, err?.message ?? err);
  }
}
console.log(`Gotowe: ${ok} OK, ${fail} błędów.`);
