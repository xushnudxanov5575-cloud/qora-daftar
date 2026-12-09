CREATE TABLE IF NOT EXISTS public.app_state (
  id text PRIMARY KEY,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.app_state ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public reads app state" ON public.app_state;
CREATE POLICY "Public reads app state"
ON public.app_state
FOR SELECT
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "Public writes app state" ON public.app_state;
CREATE POLICY "Public writes app state"
ON public.app_state
FOR INSERT
TO anon, authenticated
WITH CHECK (true);

DROP POLICY IF EXISTS "Public updates app state" ON public.app_state;
CREATE POLICY "Public updates app state"
ON public.app_state
FOR UPDATE
TO anon, authenticated
USING (true)
WITH CHECK (true);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'app_state'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.app_state;
  END IF;
END $$;
