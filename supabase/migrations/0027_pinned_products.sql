-- ============================================================================
-- PRZYPIĘTE PRODUKTY — zawsze na górze listy w sklepie
-- ============================================================================
-- is_pinned = true → produkt wyświetla się przed resztą (nowości lądują pod
-- przypiętymi). pinned_at ustala kolejność wśród przypiętych (najświeżej
-- przypięty najwyżej).

alter table public.shop_products
  add column if not exists is_pinned boolean not null default false,
  add column if not exists pinned_at timestamptz;

create index if not exists shop_products_pinned_idx
  on public.shop_products (pinned_at desc)
  where is_pinned;
