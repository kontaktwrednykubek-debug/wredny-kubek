/**
 * Pomocnicze funkcje do obsługi TikToka.
 *
 * Korzystamy z DARMOWEGO publicznego oEmbed API TikToka (bez klucza):
 *   https://www.tiktok.com/oembed?url=<link>
 * Zwraca tytuł, autora, miniaturę i HTML embeda (z którego wyciągamy video_id).
 */

export type TikTokOembed = {
  videoId: string;
  title: string | null;
  author: string | null;
  thumbnailUrl: string | null;
};

/**
 * Wyciąga ID filmu z różnych formatów linków TikToka.
 * Obsługuje:
 *   https://www.tiktok.com/@user/video/7281234567890123456
 *   https://m.tiktok.com/v/7281234567890123456.html
 * Dla skróconych linków (vm.tiktok.com/XXXX) zwraca null —
 * w takim wypadku ID bierzemy z oEmbed (data-video-id w html).
 */
export function parseVideoIdFromUrl(url: string): string | null {
  const m = url.match(/\/video\/(\d{6,25})/) || url.match(/\/v\/(\d{6,25})/);
  return m ? m[1] : null;
}

/** Wyciąga video_id z HTML embeda oEmbed (data-video-id="...") */
function parseVideoIdFromHtml(html: string): string | null {
  const m = html.match(/data-video-id="(\d{6,25})"/) || html.match(/\/video\/(\d{6,25})/);
  return m ? m[1] : null;
}

const BROWSER_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

/**
 * Sprowadza link do postaci kanonicznej: https://www.tiktok.com/@konto/video/ID
 * — bez query stringa (?lang=, ?is_from_webapp=, ?_r= itd.) i bez #hash.
 * Skrócone linki (vm.tiktok.com/…, tiktok.com/t/…) rozwija przez przekierowanie.
 */
export async function normalizeTikTokUrl(input: string): Promise<string> {
  let url = input.trim();
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`;

  if (!parseVideoIdFromUrl(url)) {
    // Skrócony link — TikTok przekierowuje na pełny adres filmu.
    try {
      const res = await fetch(url, {
        redirect: "follow",
        headers: { "User-Agent": BROWSER_UA },
        signal: AbortSignal.timeout(10_000),
      });
      if (res.url) url = res.url;
    } catch {
      // zostawiamy link jak jest — oEmbed spróbuje go rozwiązać sam
    }
  }

  try {
    const u = new URL(url);
    const id = parseVideoIdFromUrl(u.pathname);
    const user = u.pathname.match(/\/@([^/]+)/)?.[1];
    if (id && user) return `https://www.tiktok.com/@${user}/video/${id}`;
    u.search = "";
    u.hash = "";
    return u.toString();
  } catch {
    return url;
  }
}

type PageMeta = { title: string | null; author: string | null; thumbnailUrl: string | null };

/**
 * Zapasowe źródło metadanych: JSON __UNIVERSAL_DATA_FOR_REHYDRATION__ ze strony filmu.
 * Od końca 2026 oEmbed TikToka zwraca tylko iframe — bez tytułu, autora i miniatury.
 */
async function fetchTikTokPageMeta(canonicalUrl: string): Promise<PageMeta | null> {
  try {
    const res = await fetch(canonicalUrl, {
      headers: { "User-Agent": BROWSER_UA, "Accept-Language": "pl-PL,pl;q=0.9" },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return null;
    const html = await res.text();
    const m = html.match(
      /<script[^>]*id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>([\s\S]*?)<\/script>/,
    );
    if (!m) return null;
    const data = JSON.parse(m[1]);
    const item = data?.__DEFAULT_SCOPE__?.["webapp.video-detail"]?.itemInfo?.itemStruct;
    if (!item) return null;
    const v = item.video ?? {};
    return {
      title: typeof item.desc === "string" && item.desc.trim() ? item.desc.trim() : null,
      author: item.author?.nickname || item.author?.uniqueId || null,
      thumbnailUrl: v.originCover || v.cover || v.dynamicCover || null,
    };
  } catch (err) {
    console.error("[tiktok] page meta fallback failed:", err);
    return null;
  }
}

/**
 * Pobiera metadane filmu: najpierw oEmbed, a gdy brakuje tytułu / miniatury —
 * dociąga je ze strony filmu. Rzuca błędem gdy link jest nieprawidłowy lub film niedostępny.
 * Zwraca też `canonicalUrl` (link bez parametrów), który zapisujemy w bazie.
 */
export async function fetchTikTokOembed(
  rawUrl: string,
): Promise<TikTokOembed & { canonicalUrl: string }> {
  const url = await normalizeTikTokUrl(rawUrl);
  const endpoint = `https://www.tiktok.com/oembed?url=${encodeURIComponent(url)}`;
  const res = await fetch(endpoint, {
    headers: { "User-Agent": BROWSER_UA },
    // oEmbed czasem wolno odpowiada — dajemy rozsądny timeout przez AbortSignal
    signal: AbortSignal.timeout(10_000),
  });

  if (!res.ok) {
    throw new Error(
      `TikTok oEmbed zwrócił status ${res.status}. Sprawdź czy link jest publiczny i poprawny.`,
    );
  }

  const data = (await res.json()) as {
    title?: string;
    author_name?: string;
    thumbnail_url?: string;
    html?: string;
    embed_product_id?: string;
  };

  const videoId =
    parseVideoIdFromUrl(url) ??
    (data.embed_product_id && /^\d{6,25}$/.test(data.embed_product_id) ? data.embed_product_id : null) ??
    (data.html ? parseVideoIdFromHtml(data.html) : null);

  if (!videoId) {
    throw new Error(
      "Nie udało się odczytać ID filmu z linku. Wklej pełny link (np. https://www.tiktok.com/@konto/video/...).",
    );
  }

  let title = data.title?.trim() || null;
  let author = data.author_name?.trim() || null;
  let thumbnailUrl = data.thumbnail_url || null;

  if (!title || !author || !thumbnailUrl) {
    const page = await fetchTikTokPageMeta(url);
    if (page) {
      title ??= page.title;
      author ??= page.author;
      thumbnailUrl ??= page.thumbnailUrl;
    }
  }

  return { videoId, title, author, thumbnailUrl, canonicalUrl: url };
}

/**
 * URL odtwarzacza embed (gra wewnątrz iframe na naszej stronie).
 * Używamy nowego Player v1 z parametrami:
 *   loop=1  → film zapętla się (klient zostaje w sklepie)
 *   rel=0   → po zakończeniu NIE pokazuje innych filmów / linków na TikToka
 *   autoplay=1, controls=1 → standardowe sterowanie
 *   music_info=1, description=1 → wygląd zbliżony do natywnego TikToka
 *   muted=1, volume_control=0 → zawsze bez dźwięku
 */
export function tiktokEmbedUrl(videoId: string): string {
  const params = new URLSearchParams({
    loop: "1",
    autoplay: "1",
    controls: "1",
    rel: "0",
    music_info: "1",
    description: "1",
    native_context_menu: "0",
    // Zawsze bez dźwięku — bez przycisku głośności (useTikTokMuted pilnuje reszty).
    muted: "1",
    volume_control: "0",
  });
  return `https://www.tiktok.com/player/v1/${videoId}?${params.toString()}`;
}
