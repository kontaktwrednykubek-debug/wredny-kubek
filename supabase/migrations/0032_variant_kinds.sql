-- ============================================================================
-- RODZAJE WARIANTÓW — osobne grupy dodatków do produktu
-- ============================================================================
-- Tabela cup_color_variants trzyma teraz kilka rodzajów wariantów:
--   color — kolor kubka (jak dotychczas, zastępuje cenę bazową produktu)
--   box   — pudełko prezentowe (box)
--   drink — kawa / herbata
--   mug   — kubek ozdobny
-- Dodatki (box/drink/mug) mają własny stan magazynowy (stock_count) i dopłatę
-- (price_grosze; NULL = w cenie). Produkt wybiera dostępne dodatki w
-- shop_products.variants.addons = { box: [id], drink: [id], mug: [id] }.

alter table public.cup_color_variants
  add column if not exists kind text not null default 'color';

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'cup_color_variants_kind_check'
  ) then
    alter table public.cup_color_variants
      add constraint cup_color_variants_kind_check
      check (kind in ('color', 'box', 'drink', 'mug'));
  end if;
end $$;

-- Wybrane dodatki w pozycji zamówienia — do zdjęcia stanu po płatności.
alter table public.orders
  add column if not exists addon_ids text[] not null default '{}';
