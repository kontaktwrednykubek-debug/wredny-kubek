-- Licznik sprzedaży liczy SZTUKI, a nie osoby (zmiana względem 0035).
-- shop_products.sold_count = suma `quantity` z opłaconych zamówień
-- (PAID, IN_PRODUCTION, SHIPPED, DELIVERED). Wymaga migracji 0035 —
-- trigger z 0035 zostaje, podmieniamy tylko funkcję liczącą.

create or replace function public.recompute_product_sold_count(p_slug text)
returns void
language sql
security definer
set search_path = public
as $$
  update public.shop_products sp
     set sold_count = (
       select coalesce(sum(greatest(coalesce(o.quantity, 1), 0)), 0)
         from public.orders o
        where o.product_id = 'shop:' || p_slug
          and o.status in ('PAID', 'IN_PRODUCTION', 'SHIPPED', 'DELIVERED')
     )
   where sp.slug = p_slug;
$$;

-- Zmiana ilości w zamówieniu (np. korekta w panelu) też przelicza licznik.
drop trigger if exists orders_sold_count on public.orders;
create trigger orders_sold_count
  after insert or delete or update of status, product_id, quantity
  on public.orders
  for each row execute function public.orders_sold_count_trigger();

-- Przeliczenie wszystkich produktów według nowej zasady.
do $$
declare r record;
begin
  for r in select slug from public.shop_products loop
    perform public.recompute_product_sold_count(r.slug);
  end loop;
end $$;
