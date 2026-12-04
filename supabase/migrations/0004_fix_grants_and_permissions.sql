-- =============================================================================
-- Mesa Aberta Manaus — Migration 0004: Correção Completa de GRANTs, Permissões & Backfill
-- Execute este arquivo no SQL Editor do Supabase para liberar todas as tabelas,
-- views, funções RPC e garantir compatibilidade completa com as evoluções v2/v3.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. GARANTIR COLUNAS E TABELAS DAS EVOLUÇÕES 0002 E 0003 (Idempotente)
-- -----------------------------------------------------------------------------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS avatar_preset TEXT,
  ADD COLUMN IF NOT EXISTS boardgame_story TEXT,
  ADD COLUMN IF NOT EXISTS hobby_time TEXT,
  ADD COLUMN IF NOT EXISTS availability_days TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS availability_periods TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS availability_notes TEXT;

CREATE TABLE IF NOT EXISTS public.profile_private_data (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  default_address TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.profile_private_data ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "profile_private_data_own_all" ON public.profile_private_data;
CREATE POLICY "profile_private_data_own_all" ON public.profile_private_data
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

ALTER TABLE public.game_tables
  ALTER COLUMN full_address DROP NOT NULL;

ALTER TABLE public.game_tables
  ADD COLUMN IF NOT EXISTS address_visibility TEXT NOT NULL DEFAULT 'approved',
  ADD COLUMN IF NOT EXISTS public_address TEXT,
  ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'boardgame',
  ADD COLUMN IF NOT EXISTS decide_on_spot BOOLEAN NOT NULL DEFAULT FALSE;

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
      AND role = 'admin'
  );
$$;

CREATE TABLE IF NOT EXISTS public.venues (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  services TEXT[] NOT NULL DEFAULT '{}',
  neighborhood TEXT NOT NULL,
  address TEXT NOT NULL,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  opening_hours TEXT,
  phone_whatsapp TEXT,
  instagram_url TEXT,
  website_url TEXT,
  image_url TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  submitted_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.venues ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "venues_select_policy" ON public.venues;
CREATE POLICY "venues_select_policy" ON public.venues
  FOR SELECT
  USING (
    status = 'approved'
    OR auth.uid() = submitted_by
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "venues_insert_policy" ON public.venues;
CREATE POLICY "venues_insert_policy" ON public.venues
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_admin()
    OR (status = 'pending' AND auth.uid() = submitted_by)
  );

DROP POLICY IF EXISTS "venues_update_admin_only" ON public.venues;
CREATE POLICY "venues_update_admin_only" ON public.venues
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "venues_delete_admin_only" ON public.venues;
CREATE POLICY "venues_delete_admin_only" ON public.venues
  FOR DELETE TO authenticated
  USING (public.is_admin());

INSERT INTO storage.buckets (id, name, public)
VALUES ('venue-images', 'venue-images', TRUE)
ON CONFLICT (id) DO UPDATE SET public = TRUE;

DROP POLICY IF EXISTS "storage_public_read_venues" ON storage.objects;
CREATE POLICY "storage_public_read_venues" ON storage.objects
  FOR SELECT
  USING (bucket_id = 'venue-images');

DROP POLICY IF EXISTS "storage_authenticated_upload_venues" ON storage.objects;
CREATE POLICY "storage_authenticated_upload_venues" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'venue-images'
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
  );

-- -----------------------------------------------------------------------------
-- 2. GRANTS EXPLICITOS NO SCHEMA PUBLIC (Corrige erro 42501 permission denied)
-- -----------------------------------------------------------------------------
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

-- Service Role com acesso total
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL FUNCTIONS IN SCHEMA public TO service_role;

-- Tabelas de leitura pública (RLS controla o que cada um pode escrever/ver)
GRANT SELECT ON public.profiles TO anon, authenticated;
GRANT INSERT, UPDATE ON public.profiles TO authenticated;

GRANT SELECT ON public.games TO anon, authenticated;
GRANT INSERT, UPDATE ON public.games TO authenticated;

GRANT SELECT ON public.user_games TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.user_games TO authenticated;

GRANT SELECT ON public.table_games TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.table_games TO authenticated;

GRANT SELECT ON public.table_participants TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.table_participants TO authenticated;

GRANT SELECT ON public.teams TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.teams TO authenticated;

GRANT SELECT ON public.team_members TO anon, authenticated;
GRANT INSERT, DELETE ON public.team_members TO authenticated;

GRANT SELECT ON public.competitions TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.competitions TO authenticated;

GRANT SELECT ON public.ranking_points TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.ranking_points TO authenticated;

GRANT SELECT ON public.events TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.events TO authenticated;

GRANT SELECT ON public.venues TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.venues TO authenticated;

-- Tabelas exclusivamente autenticadas (RLS restringe ao dono/participantes)
REVOKE ALL ON public.messages FROM anon;
GRANT SELECT, INSERT ON public.messages TO authenticated;

REVOKE ALL ON public.profile_private_data FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profile_private_data TO authenticated;

-- Privacidade crítica em game_tables: full_address permanece revogado
REVOKE ALL ON public.game_tables FROM anon, authenticated;
GRANT SELECT (
  id,
  host_id,
  title,
  description,
  scheduled_at,
  estimated_duration_minutes,
  max_players,
  difficulty,
  neighborhood,
  status,
  address_visibility,
  public_address,
  latitude,
  longitude,
  category,
  decide_on_spot,
  created_at
) ON public.game_tables TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.game_tables TO authenticated;

-- Views de Ranking LABG
GRANT SELECT ON public.v_monthly_individual_ranking TO anon, authenticated;
GRANT SELECT ON public.v_monthly_team_ranking TO anon, authenticated;
GRANT SELECT ON public.v_annual_individual_ranking TO anon, authenticated;
GRANT SELECT ON public.v_annual_team_ranking TO anon, authenticated;

-- Funções públicas / RPC
GRANT EXECUTE ON FUNCTION public.get_table_address(UUID) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_organizer_or_admin() TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated, service_role;

-- Garantir privilégios padrão futuros para service_role
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO service_role;

-- -----------------------------------------------------------------------------
-- 3. BACKFILL DE PERFIS PARA CONTAS JÁ EXISTENTES EM auth.users
-- -----------------------------------------------------------------------------
INSERT INTO public.profiles (id, username, full_name, avatar_url, neighborhood)
SELECT
  u.id,
  CASE
    WHEN LENGTH(REGEXP_REPLACE(LOWER(COALESCE(NULLIF(TRIM(u.raw_user_meta_data ->> 'username'), ''), SPLIT_PART(COALESCE(u.email, 'jogador'), '@', 1))), '[^a-z0-9_]', '', 'g')) >= 3
      THEN SUBSTR(REGEXP_REPLACE(LOWER(COALESCE(NULLIF(TRIM(u.raw_user_meta_data ->> 'username'), ''), SPLIT_PART(COALESCE(u.email, 'jogador'), '@', 1))), '[^a-z0-9_]', '', 'g'), 1, 18) || '_' || SUBSTR(u.id::TEXT, 1, 4)
    ELSE 'jogador_' || SUBSTR(u.id::TEXT, 1, 6)
  END,
  NULLIF(TRIM(u.raw_user_meta_data ->> 'full_name'), ''),
  NULLIF(TRIM(u.raw_user_meta_data ->> 'avatar_url'), ''),
  COALESCE(NULLIF(TRIM(u.raw_user_meta_data ->> 'neighborhood'), ''), 'Outros')
FROM auth.users u
WHERE NOT EXISTS (
  SELECT 1 FROM public.profiles p WHERE p.id = u.id
)
ON CONFLICT (id) DO NOTHING;
