-- ============================================================================
-- WREDNY BOKS — pakiet z wysyłką wliczoną w cenę
-- ============================================================================
-- is_box = true → produkt jest „Wrednym Boksem”. Boks wysyłany jest osobno
-- (raz w miesiącu), a wysyłka jest wliczona w jego cenę:
--   • sam boks w koszyku          → dostawa 0 zł
--   • boks + inne produkty        → dostawę liczymy tylko z innych produktów
--                                   (tak, jakby boksa nie było w koszyku)

alter table public.shop_products
  add column if not exists is_box boolean not null default false;
