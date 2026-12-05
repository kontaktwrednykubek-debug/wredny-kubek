import { NextResponse } from "next/server";
import sharp from "sharp";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const MAX_BYTES = 15 * 1024 * 1024;
const ALLOWED = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"];
const WEBP_QUALITY = 85;

const DIMENSIONS = {
  desktop: { width: 1920, height: 1080 }, // 16:9 — pełny ekran
  mobile:  { width: 640,  height: 960 },  // 2:3 — pionowy / kwadratowy telefon
};

export async function POST(req: Request) {
  const supabase = createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (profile?.role !== "ADMIN") return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  const deviceRaw = form?.get("device") as string;
  // "popup" — grafika do wyskakującego okienka: bez przycinania, z przezroczystością.
  const isPopup = deviceRaw === "popup";
  const device = deviceRaw === "mobile" ? "mobile" : "desktop";
  if (!(file instanceof File)) return NextResponse.json({ error: "no_file" }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "file_too_large" }, { status: 400 });
  if (!ALLOWED.includes(file.type)) return NextResponse.json({ error: "invalid_type" }, { status: 400 });

  const { width, height } = DIMENSIONS[device];

  let webpBuffer: Buffer;
  try {
    const inputBuffer = Buffer.from(await file.arrayBuffer());
    webpBuffer = await sharp(inputBuffer)
      .rotate()
      .resize(
        isPopup
          ? { width: 900, height: 900, fit: "inside", withoutEnlargement: true }
          : { width, height, fit: "cover", position: "center", withoutEnlargement: true },
      )
      .webp({ quality: WEBP_QUALITY, effort: 4 })
      .toBuffer();
  } catch {
    return NextResponse.json({ error: "conversion_failed" }, { status: 500 });
  }

  const path = `banners/${isPopup ? "popup" : device}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.webp`;

  const { error } = await supabase.storage
    .from("shop-products")
    .upload(path, webpBuffer, { contentType: "image/webp", cacheControl: "31536000", upsert: false });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const { data } = supabase.storage.from("shop-products").getPublicUrl(path);
  return NextResponse.json({
    url: data.publicUrl,
    path,
    originalSize: file.size,
    finalSize: webpBuffer.length,
  });
}
