import { createSupabaseServiceClient } from "@/lib/supabase/service";

/**
 * Pobiera miniaturę z TikToka i zapisuje ją na stałe w Supabase Storage,
 * żeby nie zniknęła gdy TikTok wygasi tymczasowy URL. Zwraca publiczny URL
 * lub null gdy się nie uda (wtedy używamy oryginalnego URL jako fallback).
 */
export async function storeTikTokThumbnail(
  thumbnailUrl: string | null,
  videoId: string,
): Promise<string | null> {
  if (!thumbnailUrl) return null;
  try {
    const res = await fetch(thumbnailUrl, { signal: AbortSignal.timeout(10_000) });
    if (!res.ok) return thumbnailUrl;
    const buffer = Buffer.from(await res.arrayBuffer());
    const contentType = res.headers.get("content-type") ?? "image/jpeg";
    const ext = contentType.includes("png") ? "png" : contentType.includes("webp") ? "webp" : "jpg";
    const path = `tiktoks/${videoId}-${Date.now()}.${ext}`;

    const supabase = createSupabaseServiceClient();
    const { error } = await supabase.storage
      .from("shop-products")
      .upload(path, buffer, { contentType, cacheControl: "31536000", upsert: true });
    if (error) {
      console.error("[tiktoks] thumbnail upload failed:", error);
      return thumbnailUrl; // fallback do oryginalnego URL
    }
    const { data } = supabase.storage.from("shop-products").getPublicUrl(path);
    return data.publicUrl;
  } catch (err) {
    console.error("[tiktoks] storeThumbnail error:", err);
    return thumbnailUrl;
  }
}
