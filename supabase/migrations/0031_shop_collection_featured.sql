-- Kontener kolekcji: wybrany „główny produkt” — pierwszy w pasku i na dużym
-- kwadracie (gdy kontener nie ma filmu ani zdjęcia).
alter table public.shop_collections
  add column if not exists featured_slug text;
