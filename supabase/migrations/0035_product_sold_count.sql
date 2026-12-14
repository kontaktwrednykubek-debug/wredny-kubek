-- Licznik „X osób kupiło ten produkt" — liczony WYŁĄCZNIE z realnych,
-- opłaconych zamówień (nikt go nie wpisuje ręcznie).
--
-- shop_products.sold_count = liczba RÓŻNYCH kupujących, którzy opłacili
-- produkt. Kupujący = konto (user_id), a dla gościa e-mail z danych wysyłki.
-- Kilka sztuk / kilka wariantów tego samego kubka u jednej osoby = 1 osoba.
--
-- Liczą się statusy po płatności: PAID, IN_PRODUCTION, SHIPPED, DELIVERED.
-- PENDING (porzucony koszyk) i CANCELLED się nie liczą — anulowanie albo
-- usunięcie zamówienia automatycznie zmniejsza licznik.
--
-- Licznik jest zawsze PRZELICZANY od zera z tabeli orders (nie +1/-1),
-- więc nie może się „rozjechać" z rzeczywistością.

alter table public.shop_products
  add column if not exists sold_count integer not null default 0;

create or replace function public.recompute_product_sold_count(p_slug text)
returns void
language sql
security definer
set search_path = public
as $$
  update public.shop_products sp
     set sold_count = (
       select count(distinct coalesce(
                o.user_id::text,
                lower(nullif(trim(o.shipping_info->>'email'), '')),
                o.id::text
              ))
         from public.orders o
        where o.product_id = 'shop:' || p_slug
          and o.status in ('PAID', 'IN_PRODUCTION', 'SHIPPED', 'DELIVERED')
     )
   where sp.slug = p_slug;
$$;

create or replace function public.orders_sold_count_trigger()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op in ('UPDATE', 'DELETE') and old.product_id like 'shop:%' then
    perform public.recompute_product_sold_count(substr(old.product_id, 6));
  end if;
  if tg_op in ('INSERT', 'UPDATE') and new.product_id like 'shop:%'
     and (tg_op = 'INSERT' or new.product_id is distinct from old.product_id) then
    perform public.recompute_product_sold_count(substr(new.product_id, 6));
  end if;
  return null;
end;
$$;

drop trigger if exists orders_sold_count on public.orders;
create trigger orders_sold_count
  after insert or delete or update of status, product_id, user_id
  on public.orders
  for each row execute function public.orders_sold_count_trigger();

-- Uzupełnienie licznika z dotychczasowych zamówień.
do $$
declare r record;
begin
  for r in select slug from public.shop_products loop
    perform public.recompute_product_sold_count(r.slug);
  end loop;
end $$;
