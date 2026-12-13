-- Nowy, osobny rodzaj wariantu: czekolada (różne rodzaje czekolady jako dodatek).
-- Wymaga migracji 0032.
alter table public.cup_color_variants
  drop constraint if exists cup_color_variants_kind_check;

alter table public.cup_color_variants
  add constraint cup_color_variants_kind_check
  check (kind in ('color', 'box', 'drink', 'mug', 'chocolate'));
