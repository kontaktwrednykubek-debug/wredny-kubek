-- ============================================================================
-- KONTENERY KOLEKCJI W SKLEPIE (telefon i tablet)
-- ============================================================================
-- Ustawiane w panelu (Kontenery w sklepie). Na /sklep (kategoria „Wszystkie”)
-- co N kafelków wstawiany jest kontener: duży kwadrat (film / zdjęcie / TikTok)
-- i przewijany pasek produktów z wybranej kategorii.
-- Zapis tylko przez API admina (service role); odczyt publiczny.

create table if not exists public.shop_collections (
  id            uuid primary key default gen_random_uuid(),
  title         text not null,
  subtitle      text,
  category_slug text not null,
  media_type    text not null default 'none',   -- 'none' | 'video' | 'image' | 'tiktok'
  video_url     text,
  image_url     text,
  tiktok_url    text,
  max_products  int  not null default 12,
  active        boolean not null default true,
  sort_order    int  not null default 0,
  created_at    timestamptz not null default now()
);

alter table public.shop_collections enable row level security;
drop policy if exists "shop_collections: public read" on public.shop_collections;
create policy "shop_collections: public read" on public.shop_collections for select using (true);

-- Ustawienia ogólne (jeden wiersz): co ile kafelków wstawiać kontener.
create table if not exists public.shop_collection_settings (
  id       int primary key default 1 check (id = 1),
  every_n  int not null default 6
);
insert into public.shop_collection_settings (id, every_n) values (1, 6)
  on conflict (id) do nothing;

alter table public.shop_collection_settings enable row level security;
drop policy if exists "shop_collection_settings: public read" on public.shop_collection_settings;
create policy "shop_collection_settings: public read" on public.shop_collection_settings for select using (true);

-- Osobny kosz na filmy i zdjęcia kontenerów (do 100 MB na plik).
-- Wgrywanie bezpośrednio z przeglądarki admina przez podpisany link z API.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'shop-media',
  'shop-media',
  true,
  104857600,
  array['video/mp4', 'video/webm', 'video/quicktime', 'image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
