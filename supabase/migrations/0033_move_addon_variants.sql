-- Przeniesienie dodatków dodanych wcześniej jako „kolory" do właściwych grup.
-- Wymaga migracji 0032 (kolumna kind). Żaden z tych wariantów nie był
-- podpięty pod produkt jako kolor, więc produktów nie trzeba poprawiać.

-- Pudełka prezentowe (boxy)
update public.cup_color_variants set kind = 'box' where id in (
  'aa00d44d-9296-40b8-8af0-dfa49164fc4b', -- Pudełko fioletowe
  '6091986b-3bb7-4fe2-9db3-91bf49ce6fee', -- Pudelko Olivkowe
  'd8c98a6e-3887-4ee0-b12d-1eff629e6c3e', -- Pudełko Różowe
  'd664ba39-2a98-46bd-8798-fbe2ae000206' -- Pudełko Bordowe
);

-- Kawa i herbata
update public.cup_color_variants set kind = 'drink' where id in (
  '6dd4f429-26a3-4486-a09b-0ec20d9a43e3', -- Kawa Choccolade
  '2c12cd8c-24f7-4589-9778-a49740f0b807', -- Kawa Vanillie
  'db24fd08-ff90-4056-9f5a-a6fc718b737b', -- Kawa Cinnamon
  '3c53ea96-d93e-4fd2-b7b9-770ff3ba0a68' -- Kawa Irish
);

-- Kubki ozdobne
update public.cup_color_variants set kind = 'mug' where id in (
  'f7e835a2-7a41-4feb-8589-75bcde25c45e', -- Kubek 3
  'a2c13814-8479-4e36-ad1e-e699f0cd3d3d', -- Kubek Winter
  '58bac06f-4f17-4e84-a4ba-c4d584f166dd', -- Kubek Jasny
  '70fcf3d8-4713-44b1-976b-005e9ed95bfd' -- Kubek 2
);
