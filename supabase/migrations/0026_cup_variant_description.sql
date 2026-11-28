-- Krótki opis koloru kubka — wyświetlany na stronie produktu pod kafelkami
-- wariantów (między wyborem koloru a specyfikacją). Zmienia się wraz z kolorem.
ALTER TABLE public.cup_color_variants
  ADD COLUMN IF NOT EXISTS description text;
