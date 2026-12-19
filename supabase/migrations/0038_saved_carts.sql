-- Koszyki zapisywane na serwerze (porzucone koszyki + przypomnienia mailem).
-- Zapisujemy koszyki zalogowanych klientów i gości, którzy wpisali e-mail w formularzu zamówienia.
-- consent = false po kliknięciu „wypisz” w mailu — wtedy przypomnień już nie wysyłamy.
CREATE TABLE IF NOT EXISTS public.saved_carts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- 'u:<user_id>' dla zalogowanych, 'e:<email>' dla gości
  cart_key text NOT NULL UNIQUE,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  item_count integer NOT NULL DEFAULT 0,
  total_grosze integer NOT NULL DEFAULT 0,
  consent boolean NOT NULL DEFAULT true,
  consent_at timestamptz,
  -- Token do linku „wróć do koszyka” i wypisania się z przypomnień
  token uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  reminded_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS saved_carts_reminder_idx
  ON public.saved_carts (consent, reminded_at, updated_at);
CREATE INDEX IF NOT EXISTS saved_carts_email_idx ON public.saved_carts (lower(email));

-- Tylko serwer (service role) — bez polityk dla klientów.
ALTER TABLE public.saved_carts ENABLE ROW LEVEL SECURITY;
