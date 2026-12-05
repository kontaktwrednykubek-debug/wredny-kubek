-- ============================================================================
-- WYSKAKUJĄCE OKIENKA (popupy) — np. „Mikołajki: kod MIKOLAJ26 tylko dziś!”
-- ============================================================================
-- Ustawiane w panelu (Okienka). Na stronie pokazuje się pierwsze aktywne
-- okienko (sort_order), po delay_seconds, raz dziennie na odwiedzającego.
-- Zapis tylko przez API admina (service role); odczyt publiczny.

create table if not exists public.popups (
  id            uuid primary key default gen_random_uuid(),
  title         text not null,
  text          text,
  code          text,
  image_url     text,
  decoration    text not null default 'none',   -- 'none' | 'santa'
  bg_color      text not null default '#b91c1c',
  text_color    text not null default '#ffffff',
  button_text   text,
  button_link   text,
  delay_seconds int  not null default 12,
  pages         text not null default 'all',    -- 'all' | 'home'
  starts_at     timestamptz,
  ends_at       timestamptz,
  active        boolean not null default false,
  sort_order    int not null default 0,
  created_at    timestamptz not null default now()
);

alter table public.popups enable row level security;
drop policy if exists "popups: public read" on public.popups;
create policy "popups: public read" on public.popups for select using (true);
