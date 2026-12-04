-- =============================================================================
-- BG Manaus — Migration 0002: Evolução (Perfil Completo, Privacidade, Lugares, Seed)
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. NOVOS CAMPOS EM PROFILES (História, Hobby, Disponibilidade e Avatar Pronto)
-- -----------------------------------------------------------------------------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS avatar_preset TEXT,
  ADD COLUMN IF NOT EXISTS boardgame_story TEXT,
  ADD COLUMN IF NOT EXISTS hobby_time TEXT,
  ADD COLUMN IF NOT EXISTS availability_days TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS availability_periods TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS availability_notes TEXT;

-- -----------------------------------------------------------------------------
-- 2. TABELA PRIVADA PARA ENDEREÇO PADRÃO DO JOGADOR (Apenas uso em criação de mesa)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profile_private_data (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  default_address TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_profile_private_data_updated_at ON public.profile_private_data;
CREATE TRIGGER trg_profile_private_data_updated_at
  BEFORE UPDATE ON public.profile_private_data
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_updated_at();

ALTER TABLE public.profile_private_data ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "profile_private_data_own_all" ON public.profile_private_data;
CREATE POLICY "profile_private_data_own_all" ON public.profile_private_data
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- -----------------------------------------------------------------------------
-- 3. EVOLUÇÃO DE GAME_TABLES (Endereço opcional / público / coordenadas no mapa)
-- -----------------------------------------------------------------------------
ALTER TABLE public.game_tables
  ALTER COLUMN full_address DROP NOT NULL;

ALTER TABLE public.game_tables
  ADD COLUMN IF NOT EXISTS address_visibility TEXT NOT NULL DEFAULT 'approved',
  ADD COLUMN IF NOT EXISTS public_address TEXT,
  ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'game_tables_address_visibility_check'
  ) THEN
    ALTER TABLE public.game_tables
      ADD CONSTRAINT game_tables_address_visibility_check
      CHECK (address_visibility IN ('public', 'approved', 'neighborhood_only'));
  END IF;
END $$;

REVOKE SELECT ON public.game_tables FROM anon, authenticated;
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
  created_at
) ON public.game_tables TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.game_tables TO authenticated;

CREATE OR REPLACE FUNCTION public.get_table_address(p_table_id UUID)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_row RECORD;
BEGIN
  SELECT gt.host_id, gt.full_address, gt.public_address, gt.address_visibility
    INTO v_row
  FROM public.game_tables gt
  WHERE gt.id = p_table_id;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  IF v_row.address_visibility = 'public' THEN
    RETURN COALESCE(NULLIF(TRIM(v_row.public_address), ''), NULLIF(TRIM(v_row.full_address), ''));
  END IF;

  IF v_uid IS NULL THEN
    RETURN NULL;
  END IF;

  IF v_row.host_id = v_uid THEN
    RETURN NULLIF(TRIM(v_row.full_address), '');
  END IF;

  IF v_row.address_visibility = 'approved' AND EXISTS (
    SELECT 1
    FROM public.table_participants tp
    WHERE tp.table_id = p_table_id
      AND tp.user_id = v_uid
      AND tp.status = 'approved'
  ) THEN
    RETURN NULLIF(TRIM(v_row.full_address), '');
  END IF;

  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.get_table_address(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_table_address(UUID) TO anon, authenticated;

-- -----------------------------------------------------------------------------
-- 4. HELPER ADMIN & VITRINE DE LUGARES EM MANAUS (public.venues)
-- -----------------------------------------------------------------------------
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

CREATE INDEX IF NOT EXISTS idx_venues_status ON public.venues (status);
CREATE INDEX IF NOT EXISTS idx_venues_neighborhood ON public.venues (neighborhood);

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

-- Bucket Storage para fotos de lojas/luderias em Manaus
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

DROP POLICY IF EXISTS "storage_authenticated_update_venues" ON storage.objects;
CREATE POLICY "storage_authenticated_update_venues" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'venue-images'
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
  )
  WITH CHECK (
    bucket_id = 'venue-images'
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
  );

DROP POLICY IF EXISTS "storage_authenticated_delete_venues" ON storage.objects;
CREATE POLICY "storage_authenticated_delete_venues" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'venue-images'
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
  );

-- -----------------------------------------------------------------------------
-- 5. SEED INICIAL DO CATÁLOGO DE JOGOS POPULARES EM PT-BR
-- -----------------------------------------------------------------------------
INSERT INTO public.games (
  external_id,
  source,
  title,
  original_title,
  weight,
  playtime_minutes,
  min_players,
  max_players,
  mechanics
)
VALUES
  ('seed:catan', 'manual', 'Catan: O Jogo', 'CATAN', 2.30, 90, 3, 4, ARRAY['Rolagem de Dados', 'Gestão de Recursos', 'Negociação']),
  ('seed:azul', 'manual', 'Azul', 'Azul', 1.77, 45, 2, 4, ARRAY['Draft de Cartas', 'Tile Placement']),
  ('seed:wingspan', 'manual', 'Wingspan', 'Wingspan', 2.46, 70, 1, 5, ARRAY['Construção de Baralho', 'Gestão de Mão']),
  ('seed:ticket-to-ride', 'manual', 'Ticket to Ride', 'Ticket to Ride', 1.84, 60, 2, 5, ARRAY['Gestão de Mão', 'Movimento em Grade']),
  ('seed:carcassonne', 'manual', 'Carcassonne', 'Carcassonne', 1.90, 45, 2, 5, ARRAY['Tile Placement', 'Controle de Área']),
  ('seed:7-wonders', 'manual', '7 Wonders', '7 Wonders', 2.32, 30, 3, 7, ARRAY['Draft de Cartas', 'Gestão de Mão']),
  ('seed:terraforming-mars', 'manual', 'Terraforming Mars', 'Terraforming Mars', 3.26, 120, 1, 5, ARRAY['Draft de Cartas', 'Gestão de Recursos', 'Tile Placement']),
  ('seed:splendor', 'manual', 'Splendor', 'Splendor', 1.78, 30, 2, 4, ARRAY['Gestão de Recursos', 'Draft de Cartas']),
  ('seed:codenames', 'manual', 'Codenames (Código Secreto)', 'Codenames', 1.26, 15, 2, 8, ARRAY['Dedução Social', 'Cooperativo']),
  ('seed:dixit', 'manual', 'Dixit', 'Dixit', 1.20, 30, 3, 8, ARRAY['Gestão de Mão']),
  ('seed:cascadia', 'manual', 'Cascadia', 'Cascadia', 1.85, 45, 1, 4, ARRAY['Tile Placement', 'Draft de Cartas']),
  ('seed:dune-imperium', 'manual', 'Duna: Imperium', 'Dune: Imperium', 3.05, 120, 1, 4, ARRAY['Alocação de Trabalhadores', 'Construção de Baralho']),
  ('seed:root', 'manual', 'Root', 'Root', 3.82, 90, 2, 4, ARRAY['Controle de Área', 'Gestão de Mão']),
  ('seed:brass-birmingham', 'manual', 'Brass: Birmingham', 'Brass: Birmingham', 3.88, 120, 2, 4, ARRAY['Gestão de Recursos', 'Gestão de Mão']),
  ('seed:pandemic', 'manual', 'Pandemic', 'Pandemic', 2.40, 45, 2, 4, ARRAY['Cooperativo', 'Gestão de Mão']),
  ('seed:scythe', 'manual', 'Scythe', 'Scythe', 3.45, 115, 1, 5, ARRAY['Controle de Área', 'Gestão de Recursos']),
  ('seed:everdell', 'manual', 'Everdell', 'Everdell', 2.81, 80, 1, 4, ARRAY['Alocação de Trabalhadores', 'Gestão de Mão']),
  ('seed:coup', 'manual', 'Coup', 'Coup', 1.41, 15, 2, 6, ARRAY['Dedução Social']),
  ('seed:dobble', 'manual', 'Dobble', 'Spot It!', 1.04, 15, 2, 8, ARRAY['Seleção de Ações']),
  ('seed:zombicide', 'manual', 'Zombicide (2ª Edição)', 'Zombicide', 2.55, 60, 1, 6, ARRAY['Cooperativo', 'Rolagem de Dados']),
  ('seed:spirit-island', 'manual', 'Spirit Island', 'Spirit Island', 4.07, 120, 1, 4, ARRAY['Cooperativo', 'Controle de Área']),
  ('seed:quacks', 'manual', 'Quacks de Quedlinburg', 'The Quacks of Quedlinburg', 1.95, 45, 2, 4, ARRAY['Gestão de Recursos']),
  ('seed:harmonies', 'manual', 'Harmonies', 'Harmonies', 1.98, 45, 1, 4, ARRAY['Tile Placement', 'Draft de Cartas']),
  ('seed:puerto-rico', 'manual', 'Puerto Rico', 'Puerto Rico', 3.27, 120, 3, 5, ARRAY['Seleção de Ações', 'Gestão de Recursos'])
ON CONFLICT (external_id) DO NOTHING;
