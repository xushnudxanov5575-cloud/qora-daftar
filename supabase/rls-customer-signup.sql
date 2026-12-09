-- Mijoz o'z Auth akkauntiga bog'langan profilini yaratishi uchun.
-- Supabase SQL Editor'da bir marta bajaring.
DROP POLICY IF EXISTS "Customer creates own profile" ON public.customers;
CREATE POLICY "Customer creates own profile"
ON public.customers
FOR INSERT
TO authenticated
WITH CHECK (user_id = (SELECT auth.uid()));

-- Mijoz o'z profilidagi ism/manzilni keyin yangilashi uchun (ixtiyoriy).
DROP POLICY IF EXISTS "Customer updates own profile" ON public.customers;
CREATE POLICY "Customer updates own profile"
ON public.customers
FOR UPDATE
TO authenticated
USING (user_id = (SELECT auth.uid()))
WITH CHECK (user_id = (SELECT auth.uid()));
