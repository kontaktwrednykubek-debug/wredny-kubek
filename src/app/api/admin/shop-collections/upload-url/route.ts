import { NextResponse } from "next/server";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { requireAdmin } from "@/lib/discount/requireAdmin";

export const dynamic = "force-dynamic";

const BUCKET = "shop-media";
const MAX_BYTES = 100 * 1024 * 1024;
const EXT: Record<string, string> = {
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

/**
 * Podpisany link do wgrania filmu/zdjęcia kontenera prosto z przeglądarki
 * do Supabase Storage (omija limit rozmiaru zapytań na Vercelu).
 */
export async function POST(req: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  const body = (await req.json().catch(() => ({}))) as { type?: string; size?: number };
  const ext = EXT[String(body.type)];
  if (!ext)
    return NextResponse.json(
      { error: "Dozwolone pliki: MP4, WEBM, MOV, JPG, PNG, WEBP." },
      { status: 400 },
    );
  if (Number(body.size) > MAX_BYTES)
    return NextResponse.json({ error: "Plik jest za duży (max 100 MB)." }, { status: 400 });

  const kind = body.type!.startsWith("video/") ? "video" : "image";
  const path = `collections/${kind}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const supabase = createSupabaseServiceClient();
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUploadUrl(path);
  if (error) {
    const msg = /not found|bucket/i.test(error.message)
      ? "Brak miejsca na pliki (shop-media) — wklej migrację 0030_shop_collections.sql w Supabase."
      : error.message;
    return NextResponse.json({ error: msg }, { status: 500 });
  }
  const { data: pub } = supabase.storage.from(BUCKET).getPublicUrl(path);
  return NextResponse.json({ path, token: data.token, publicUrl: pub.publicUrl });
}
