-- ============================================================================
-- PASEK PROMOCYJNY + PROMOCJE (strona /promocje, zegar na stronie produktu)
-- ============================================================================
-- promo_bar           — jeden rekord: kolorowy pasek u góry każdej strony
-- promo_campaigns     — promocje (np. Black Friday, Mikołajki) z kodem i zegarem
-- promo_campaign_products — produkty objęte promocją (gdy all_products = false)
-- Zapis tylko przez API admina (service role); odczyt publiczny.

create table if not exists public.promo_bar (
  id             int primary key default 1 check (id = 1),
  enabled        boolean not null default false,
  text           text not null default '',
  bg_color       text not null default '#e11d48',
  text_color     text not null default '#ffffff',
  show_countdown boolean not null default false,
  ends_at        timestamptz,
  link           text not null default '/promocje',
  updated_at     timestamptz not null default now()
);

insert into public.promo_bar (id) values (1) on conflict (id) do nothing;

alter table public.promo_bar enable row level security;
drop policy if exists "promo_bar: public read" on public.promo_bar;
create policy "promo_bar: public read" on public.promo_bar for select using (true);

create table if not exists public.promo_campaigns (
  id             uuid primary key default gen_random_uuid(),
  title          text not null,
  description    text,
  code           text,
  image_url      text,
  starts_at      timestamptz,
  ends_at        timestamptz,
  show_countdown boolean not null default true,
  all_products   boolean not null default true,
  active         boolean not null default true,
  sort_order     int not null default 0,
  created_at     timestamptz not null default now()
);

alter table public.promo_campaigns enable row level security;
drop policy if exists "promo_campaigns: public read" on public.promo_campaigns;
create policy "promo_campaigns: public read" on public.promo_campaigns for select using (true);

create table if not exists public.promo_campaign_products (
  campaign_id  uuid not null references public.promo_campaigns(id) on delete cascade,
  product_slug text not null references public.shop_products(slug) on delete cascade on update cascade,
  primary key (campaign_id, product_slug)
);

create index if not exists promo_campaign_products_slug_idx
  on public.promo_campaign_products (product_slug);

alter table public.promo_campaign_products enable row level security;
drop policy if exists "promo_campaign_products: public read" on public.promo_campaign_products;
create policy "promo_campaign_products: public read"
  on public.promo_campaign_products for select using (true);
