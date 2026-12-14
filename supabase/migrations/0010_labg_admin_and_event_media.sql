-- =============================================================================
-- Mesa Aberta Manaus — Migration 0010: Perfil Administrador LABG + Mídia em Eventos
-- =============================================================================

-- 1. Adiciona role 'labg_admin' em profiles.role
ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_role_check;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_role_check
  CHECK (role IN ('player', 'organizer', 'labg_admin', 'admin'));

-- 2. Atualiza is_admin() para reconhecer Administradores LABG ('admin', 'labg_admin', 'organizer')
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role IN ('admin', 'labg_admin', 'organizer')
  );
$$;

-- 3. Fotos extras (galeria) e anexos nos eventos
ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS gallery_urls TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS attachments JSONB NOT NULL DEFAULT '[]'::jsonb;

-- 4. Atualiza políticas de escrita em events, competitions e ranking_points para incluir labg_admin
DROP POLICY IF EXISTS "events_update_organizer_or_staff" ON public.events;
CREATE POLICY "events_update_organizer_or_staff" ON public.events
  FOR UPDATE TO authenticated
  USING (
    auth.uid() = organizer_id
    OR public.is_admin()
  )
  WITH CHECK (
    auth.uid() = organizer_id
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "events_delete_organizer_or_staff" ON public.events;
CREATE POLICY "events_delete_organizer_or_staff" ON public.events
  FOR DELETE TO authenticated
  USING (
    auth.uid() = organizer_id
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "competitions_manage_staff" ON public.competitions;
CREATE POLICY "competitions_manage_staff" ON public.competitions
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "ranking_points_manage_staff" ON public.ranking_points;
CREATE POLICY "ranking_points_manage_staff" ON public.ranking_points
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 5. Promove Luyendyk Cardoso (@dykcard) ao grupo Administrador LABG
UPDATE public.profiles
SET role = 'labg_admin'
WHERE username = 'dykcard'
   OR id = '79ffcf09-56ba-434e-b9ea-f7ee608b3e8e';
