-- =============================================================================
-- BG Manaus — Schema Inicial Completo (PostgreSQL / Supabase)
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. PROFILES (vinculada a auth.users)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE NOT NULL,
  full_name TEXT,
  avatar_url TEXT,
  neighborhood TEXT NOT NULL DEFAULT 'Outros',
  bio TEXT,
  favorite_mechanics TEXT[] NOT NULL DEFAULT '{}',
  favorite_styles TEXT[] NOT NULL DEFAULT '{}',
  role TEXT NOT NULL DEFAULT 'player' CHECK (role IN ('player', 'organizer', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_raw_username TEXT;
  v_clean_username TEXT;
  v_final_username TEXT;
  v_neighborhood TEXT;
BEGIN
  v_raw_username := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'username'), ''),
    SPLIT_PART(COALESCE(NEW.email, 'jogador'), '@', 1)
  );

  v_clean_username := LOWER(REGEXP_REPLACE(v_raw_username, '[^a-zA-Z0-9_]', '', 'g'));
  IF LENGTH(v_clean_username) < 3 THEN
    v_clean_username := 'jogador_' || SUBSTR(NEW.id::TEXT, 1, 6);
  END IF;

  v_final_username := v_clean_username;
  IF EXISTS (SELECT 1 FROM public.profiles WHERE username = v_final_username) THEN
    v_final_username := v_clean_username || '_' || SUBSTR(NEW.id::TEXT, 1, 4);
  END IF;

  v_neighborhood := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'neighborhood'), ''),
    'Outros'
  );

  INSERT INTO public.profiles (
    id,
    username,
    full_name,
    avatar_url,
    neighborhood
  ) VALUES (
    NEW.id,
    v_final_username,
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'full_name'), ''),
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'avatar_url'), ''),
    v_neighborhood
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- -----------------------------------------------------------------------------
-- 2. GAMES (Catálogo localizado PT-BR com cache externo)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.games (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  external_id TEXT UNIQUE,
  source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('ludopedia', 'bgdb', 'manual')),
  title TEXT NOT NULL,
  original_title TEXT,
  cover_url TEXT,
  weight NUMERIC(3, 2) CHECK (weight IS NULL OR (weight >= 1.00 AND weight <= 5.00)),
  playtime_minutes INTEGER CHECK (playtime_minutes IS NULL OR playtime_minutes > 0),
  min_players INTEGER CHECK (min_players IS NULL OR min_players > 0),
  max_players INTEGER CHECK (max_players IS NULL OR max_players > 0),
  mechanics TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_games_title ON public.games (LOWER(title));

-- -----------------------------------------------------------------------------
-- 3. USER_GAMES (Ludoteca, Wishlist, Favoritos e Bazar de Usados)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_games (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  game_id UUID NOT NULL REFERENCES public.games(id) ON DELETE CASCADE,
  is_owned BOOLEAN NOT NULL DEFAULT FALSE,
  is_favorite BOOLEAN NOT NULL DEFAULT FALSE,
  want_to_play BOOLEAN NOT NULL DEFAULT FALSE,
  listing_type TEXT NOT NULL DEFAULT 'none' CHECK (listing_type IN ('none', 'sale', 'trade', 'both')),
  price NUMERIC(10, 2) CHECK (price IS NULL OR price >= 0),
  condition TEXT,
  description TEXT,
  photos TEXT[] NOT NULL DEFAULT '{}',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, game_id)
);

CREATE INDEX IF NOT EXISTS idx_user_games_user_id ON public.user_games (user_id);
CREATE INDEX IF NOT EXISTS idx_user_games_listing ON public.user_games (listing_type) WHERE listing_type <> 'none';

CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_user_games_updated_at ON public.user_games;
CREATE TRIGGER trg_user_games_updated_at
  BEFORE UPDATE ON public.user_games
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_updated_at();

-- -----------------------------------------------------------------------------
-- 4. GAME_TABLES, TABLE_GAMES e TABLE_PARTICIPANTS
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.game_tables (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  host_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  scheduled_at TIMESTAMPTZ NOT NULL,
  estimated_duration_minutes INTEGER CHECK (estimated_duration_minutes IS NULL OR estimated_duration_minutes > 0),
  max_players INTEGER NOT NULL CHECK (max_players >= 2 AND max_players <= 30),
  difficulty TEXT NOT NULL DEFAULT 'medium' CHECK (difficulty IN ('light', 'medium', 'heavy')),
  neighborhood TEXT NOT NULL,
  full_address TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'full', 'cancelled', 'finished')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_game_tables_scheduled_at ON public.game_tables (scheduled_at);
CREATE INDEX IF NOT EXISTS idx_game_tables_neighborhood ON public.game_tables (neighborhood);

CREATE TABLE IF NOT EXISTS public.table_games (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  table_id UUID NOT NULL REFERENCES public.game_tables(id) ON DELETE CASCADE,
  game_id UUID NOT NULL REFERENCES public.games(id) ON DELETE CASCADE,
  UNIQUE (table_id, game_id)
);

CREATE TABLE IF NOT EXISTS public.table_participants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  table_id UUID NOT NULL REFERENCES public.game_tables(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (table_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_table_participants_table_id ON public.table_participants (table_id);

-- Privacidade de Endereço: revogar SELECT total e liberar apenas colunas públicas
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
  v_address TEXT;
BEGIN
  IF v_uid IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT gt.full_address
    INTO v_address
  FROM public.game_tables gt
  WHERE gt.id = p_table_id
    AND (
      gt.host_id = v_uid
      OR EXISTS (
        SELECT 1
        FROM public.table_participants tp
        WHERE tp.table_id = gt.id
          AND tp.user_id = v_uid
          AND tp.status = 'approved'
      )
    );

  RETURN v_address;
END;
$$;

REVOKE ALL ON FUNCTION public.get_table_address(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_table_address(UUID) TO authenticated;

-- -----------------------------------------------------------------------------
-- 5. MESSAGES (Chat em Tempo Real: Mesas + Negociações Privadas no Bazar)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  recipient_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  table_id UUID REFERENCES public.game_tables(id) ON DELETE CASCADE,
  user_game_id UUID REFERENCES public.user_games(id) ON DELETE CASCADE,
  content TEXT NOT NULL CHECK (LENGTH(TRIM(content)) > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (table_id IS NOT NULL OR recipient_id IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_messages_table_id_created ON public.messages (table_id, created_at);
CREATE INDEX IF NOT EXISTS idx_messages_dm_created ON public.messages (sender_id, recipient_id, created_at);
CREATE INDEX IF NOT EXISTS idx_messages_user_game_id ON public.messages (user_game_id);

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- -----------------------------------------------------------------------------
-- 6. TEAMS, TEAM_MEMBERS, COMPETITIONS, RANKING_POINTS e VIEWS DE RANKING
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT UNIQUE NOT NULL,
  description TEXT,
  avatar_url TEXT,
  captain_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.team_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (team_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.competitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  competition_type TEXT NOT NULL CHECK (competition_type IN ('individual', 'team')),
  month INTEGER NOT NULL CHECK (month >= 1 AND month <= 12),
  year INTEGER NOT NULL CHECK (year >= 2020 AND year <= 2100),
  game_id UUID REFERENCES public.games(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'upcoming' CHECK (status IN ('upcoming', 'active', 'finished')),
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_competitions_year_month ON public.competitions (year, month);

CREATE TABLE IF NOT EXISTS public.ranking_points (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  competition_id UUID NOT NULL REFERENCES public.competitions(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  team_id UUID REFERENCES public.teams(id) ON DELETE CASCADE,
  points INTEGER NOT NULL CHECK (points >= 0),
  placement INTEGER CHECK (placement IS NULL OR placement >= 1),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK ((user_id IS NOT NULL AND team_id IS NULL) OR (user_id IS NULL AND team_id IS NOT NULL))
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_ranking_points_comp_user
  ON public.ranking_points (competition_id, user_id)
  WHERE user_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS ux_ranking_points_comp_team
  ON public.ranking_points (competition_id, team_id)
  WHERE team_id IS NOT NULL;

-- Views de Ranking Mensal e Anual (Temporada)
CREATE OR REPLACE VIEW public.v_monthly_individual_ranking AS
SELECT
  c.year,
  c.month,
  p.id AS user_id,
  p.username,
  p.full_name,
  p.avatar_url,
  p.neighborhood,
  COALESCE(SUM(rp.points), 0)::INTEGER AS total_points,
  COUNT(DISTINCT rp.competition_id)::INTEGER AS competitions_played,
  COUNT(*) FILTER (WHERE rp.placement = 1)::INTEGER AS wins,
  DENSE_RANK() OVER (
    PARTITION BY c.year, c.month
    ORDER BY COALESCE(SUM(rp.points), 0) DESC,
             COUNT(*) FILTER (WHERE rp.placement = 1) DESC,
             p.username ASC
  )::INTEGER AS rank_position
FROM public.ranking_points rp
JOIN public.competitions c ON c.id = rp.competition_id
JOIN public.profiles p ON p.id = rp.user_id
WHERE c.competition_type = 'individual'
  AND rp.user_id IS NOT NULL
GROUP BY c.year, c.month, p.id, p.username, p.full_name, p.avatar_url, p.neighborhood;

CREATE OR REPLACE VIEW public.v_monthly_team_ranking AS
SELECT
  c.year,
  c.month,
  t.id AS team_id,
  t.name AS team_name,
  t.avatar_url,
  COALESCE(SUM(rp.points), 0)::INTEGER AS total_points,
  COUNT(DISTINCT rp.competition_id)::INTEGER AS competitions_played,
  COUNT(*) FILTER (WHERE rp.placement = 1)::INTEGER AS wins,
  DENSE_RANK() OVER (
    PARTITION BY c.year, c.month
    ORDER BY COALESCE(SUM(rp.points), 0) DESC,
             COUNT(*) FILTER (WHERE rp.placement = 1) DESC,
             t.name ASC
  )::INTEGER AS rank_position
FROM public.ranking_points rp
JOIN public.competitions c ON c.id = rp.competition_id
JOIN public.teams t ON t.id = rp.team_id
WHERE c.competition_type = 'team'
  AND rp.team_id IS NOT NULL
GROUP BY c.year, c.month, t.id, t.name, t.avatar_url;

CREATE OR REPLACE VIEW public.v_annual_individual_ranking AS
SELECT
  c.year,
  p.id AS user_id,
  p.username,
  p.full_name,
  p.avatar_url,
  p.neighborhood,
  COALESCE(SUM(rp.points), 0)::INTEGER AS total_points,
  COUNT(DISTINCT rp.competition_id)::INTEGER AS competitions_played,
  COUNT(DISTINCT c.month)::INTEGER AS months_participated,
  COUNT(*) FILTER (WHERE rp.placement = 1)::INTEGER AS wins,
  DENSE_RANK() OVER (
    PARTITION BY c.year
    ORDER BY COALESCE(SUM(rp.points), 0) DESC,
             COUNT(*) FILTER (WHERE rp.placement = 1) DESC,
             p.username ASC
  )::INTEGER AS rank_position
FROM public.ranking_points rp
JOIN public.competitions c ON c.id = rp.competition_id
JOIN public.profiles p ON p.id = rp.user_id
WHERE c.competition_type = 'individual'
  AND rp.user_id IS NOT NULL
GROUP BY c.year, p.id, p.username, p.full_name, p.avatar_url, p.neighborhood;

CREATE OR REPLACE VIEW public.v_annual_team_ranking AS
SELECT
  c.year,
  t.id AS team_id,
  t.name AS team_name,
  t.avatar_url,
  COALESCE(SUM(rp.points), 0)::INTEGER AS total_points,
  COUNT(DISTINCT rp.competition_id)::INTEGER AS competitions_played,
  COUNT(DISTINCT c.month)::INTEGER AS months_participated,
  COUNT(*) FILTER (WHERE rp.placement = 1)::INTEGER AS wins,
  DENSE_RANK() OVER (
    PARTITION BY c.year
    ORDER BY COALESCE(SUM(rp.points), 0) DESC,
             COUNT(*) FILTER (WHERE rp.placement = 1) DESC,
             t.name ASC
  )::INTEGER AS rank_position
FROM public.ranking_points rp
JOIN public.competitions c ON c.id = rp.competition_id
JOIN public.teams t ON t.id = rp.team_id
WHERE c.competition_type = 'team'
  AND rp.team_id IS NOT NULL
GROUP BY c.year, t.id, t.name, t.avatar_url;

GRANT SELECT ON public.v_monthly_individual_ranking TO anon, authenticated;
GRANT SELECT ON public.v_monthly_team_ranking TO anon, authenticated;
GRANT SELECT ON public.v_annual_individual_ranking TO anon, authenticated;
GRANT SELECT ON public.v_annual_team_ranking TO anon, authenticated;

-- -----------------------------------------------------------------------------
-- 7. EVENTS (Anúncios de Encontrões e Torneios da Comunidade)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organizer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  event_date TIMESTAMPTZ NOT NULL,
  venue_name TEXT NOT NULL,
  neighborhood TEXT NOT NULL,
  address TEXT NOT NULL,
  banner_url TEXT,
  external_link TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_events_event_date ON public.events (event_date);

-- -----------------------------------------------------------------------------
-- 8. HELPER DE AUTORIZAÇÃO & ROW LEVEL SECURITY (RLS)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_organizer_or_admin()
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
      AND role IN ('organizer', 'admin')
  );
$$;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.games ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_games ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.table_games ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.table_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ranking_points ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;

-- PROFILES
DROP POLICY IF EXISTS "profiles_select_public" ON public.profiles;
CREATE POLICY "profiles_select_public" ON public.profiles
  FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "profiles_insert_own" ON public.profiles;
CREATE POLICY "profiles_insert_own" ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id
    AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
  );

-- GAMES
DROP POLICY IF EXISTS "games_select_public" ON public.games;
CREATE POLICY "games_select_public" ON public.games
  FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "games_insert_authenticated" ON public.games;
CREATE POLICY "games_insert_authenticated" ON public.games
  FOR INSERT TO authenticated
  WITH CHECK (TRUE);

DROP POLICY IF EXISTS "games_update_authenticated" ON public.games;
CREATE POLICY "games_update_authenticated" ON public.games
  FOR UPDATE TO authenticated
  USING (TRUE)
  WITH CHECK (TRUE);

-- USER_GAMES
DROP POLICY IF EXISTS "user_games_select_public" ON public.user_games;
CREATE POLICY "user_games_select_public" ON public.user_games
  FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "user_games_insert_own" ON public.user_games;
CREATE POLICY "user_games_insert_own" ON public.user_games
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "user_games_update_own" ON public.user_games;
CREATE POLICY "user_games_update_own" ON public.user_games
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "user_games_delete_own" ON public.user_games;
CREATE POLICY "user_games_delete_own" ON public.user_games
  FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

-- GAME_TABLES
DROP POLICY IF EXISTS "game_tables_select_public" ON public.game_tables;
CREATE POLICY "game_tables_select_public" ON public.game_tables
  FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "game_tables_insert_own" ON public.game_tables;
CREATE POLICY "game_tables_insert_own" ON public.game_tables
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = host_id);

DROP POLICY IF EXISTS "game_tables_update_own" ON public.game_tables;
CREATE POLICY "game_tables_update_own" ON public.game_tables
  FOR UPDATE TO authenticated
  USING (auth.uid() = host_id)
  WITH CHECK (auth.uid() = host_id);

DROP POLICY IF EXISTS "game_tables_delete_own" ON public.game_tables;
CREATE POLICY "game_tables_delete_own" ON public.game_tables
  FOR DELETE TO authenticated
  USING (auth.uid() = host_id);

-- TABLE_GAMES
DROP POLICY IF EXISTS "table_games_select_public" ON public.table_games;
CREATE POLICY "table_games_select_public" ON public.table_games
  FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "table_games_manage_host" ON public.table_games;
CREATE POLICY "table_games_manage_host" ON public.table_games
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.game_tables gt
      WHERE gt.id = table_id AND gt.host_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.game_tables gt
      WHERE gt.id = table_id AND gt.host_id = auth.uid()
    )
  );

-- TABLE_PARTICIPANTS
DROP POLICY IF EXISTS "table_participants_select_public" ON public.table_participants;
CREATE POLICY "table_participants_select_public" ON public.table_participants
  FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "table_participants_insert_self" ON public.table_participants;
CREATE POLICY "table_participants_insert_self" ON public.table_participants
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND status = 'pending');

DROP POLICY IF EXISTS "table_participants_update_host" ON public.table_participants;
CREATE POLICY "table_participants_update_host" ON public.table_participants
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.game_tables gt
      WHERE gt.id = table_id AND gt.host_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.game_tables gt
      WHERE gt.id = table_id AND gt.host_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "table_participants_delete_self_or_host" ON public.table_participants;
CREATE POLICY "table_participants_delete_self_or_host" ON public.table_participants
  FOR DELETE TO authenticated
  USING (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM public.game_tables gt
      WHERE gt.id = table_id AND gt.host_id = auth.uid()
    )
  );

-- MESSAGES
DROP POLICY IF EXISTS "messages_select_authorized" ON public.messages;
CREATE POLICY "messages_select_authorized" ON public.messages
  FOR SELECT TO authenticated
  USING (
    (
      table_id IS NOT NULL
      AND (
        EXISTS (
          SELECT 1 FROM public.game_tables gt
          WHERE gt.id = table_id AND gt.host_id = auth.uid()
        )
        OR EXISTS (
          SELECT 1 FROM public.table_participants tp
          WHERE tp.table_id = messages.table_id
            AND tp.user_id = auth.uid()
            AND tp.status = 'approved'
        )
      )
    )
    OR (
      table_id IS NULL
      AND (auth.uid() = sender_id OR auth.uid() = recipient_id)
    )
  );

DROP POLICY IF EXISTS "messages_insert_authorized" ON public.messages;
CREATE POLICY "messages_insert_authorized" ON public.messages
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = sender_id
    AND (
      (
        table_id IS NOT NULL
        AND (
          EXISTS (
            SELECT 1 FROM public.game_tables gt
            WHERE gt.id = table_id AND gt.host_id = auth.uid()
          )
          OR EXISTS (
            SELECT 1 FROM public.table_participants tp
            WHERE tp.table_id = messages.table_id
              AND tp.user_id = auth.uid()
              AND tp.status = 'approved'
          )
        )
      )
      OR (
        table_id IS NULL
        AND recipient_id IS NOT NULL
        AND recipient_id <> auth.uid()
      )
    )
  );

-- TEAMS & TEAM_MEMBERS
DROP POLICY IF EXISTS "teams_select_public" ON public.teams;
CREATE POLICY "teams_select_public" ON public.teams
  FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "teams_insert_captain" ON public.teams;
CREATE POLICY "teams_insert_captain" ON public.teams
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = captain_id);

DROP POLICY IF EXISTS "teams_update_captain" ON public.teams;
CREATE POLICY "teams_update_captain" ON public.teams
  FOR UPDATE TO authenticated
  USING (auth.uid() = captain_id OR public.is_organizer_or_admin())
  WITH CHECK (auth.uid() = captain_id OR public.is_organizer_or_admin());

DROP POLICY IF EXISTS "teams_delete_captain" ON public.teams;
CREATE POLICY "teams_delete_captain" ON public.teams
  FOR DELETE TO authenticated
  USING (auth.uid() = captain_id OR public.is_organizer_or_admin());

DROP POLICY IF EXISTS "team_members_select_public" ON public.team_members;
CREATE POLICY "team_members_select_public" ON public.team_members
  FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "team_members_manage_captain_or_self" ON public.team_members;
CREATE POLICY "team_members_manage_captain_or_self" ON public.team_members
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM public.teams t
      WHERE t.id = team_id AND t.captain_id = auth.uid()
    )
    OR public.is_organizer_or_admin()
  );

DROP POLICY IF EXISTS "team_members_delete_captain_or_self" ON public.team_members;
CREATE POLICY "team_members_delete_captain_or_self" ON public.team_members
  FOR DELETE TO authenticated
  USING (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM public.teams t
      WHERE t.id = team_id AND t.captain_id = auth.uid()
    )
    OR public.is_organizer_or_admin()
  );

-- COMPETITIONS & RANKING_POINTS
DROP POLICY IF EXISTS "competitions_select_public" ON public.competitions;
CREATE POLICY "competitions_select_public" ON public.competitions
  FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "competitions_manage_staff" ON public.competitions;
CREATE POLICY "competitions_manage_staff" ON public.competitions
  FOR ALL TO authenticated
  USING (public.is_organizer_or_admin())
  WITH CHECK (public.is_organizer_or_admin());

DROP POLICY IF EXISTS "ranking_points_select_public" ON public.ranking_points;
CREATE POLICY "ranking_points_select_public" ON public.ranking_points
  FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "ranking_points_manage_staff" ON public.ranking_points;
CREATE POLICY "ranking_points_manage_staff" ON public.ranking_points
  FOR ALL TO authenticated
  USING (public.is_organizer_or_admin())
  WITH CHECK (public.is_organizer_or_admin());

-- EVENTS
DROP POLICY IF EXISTS "events_select_public" ON public.events;
CREATE POLICY "events_select_public" ON public.events
  FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "events_insert_authenticated" ON public.events;
CREATE POLICY "events_insert_authenticated" ON public.events
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = organizer_id);

DROP POLICY IF EXISTS "events_update_own_or_staff" ON public.events;
CREATE POLICY "events_update_own_or_staff" ON public.events
  FOR UPDATE TO authenticated
  USING (auth.uid() = organizer_id OR public.is_organizer_or_admin())
  WITH CHECK (auth.uid() = organizer_id OR public.is_organizer_or_admin());

DROP POLICY IF EXISTS "events_delete_own_or_staff" ON public.events;
CREATE POLICY "events_delete_own_or_staff" ON public.events
  FOR DELETE TO authenticated
  USING (auth.uid() = organizer_id OR public.is_organizer_or_admin());

-- -----------------------------------------------------------------------------
-- 9. STORAGE BUCKETS & POLICIES
-- -----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('avatars', 'avatars', TRUE),
  ('used-games', 'used-games', TRUE),
  ('event-banners', 'event-banners', TRUE)
ON CONFLICT (id) DO UPDATE SET public = TRUE;

DROP POLICY IF EXISTS "storage_public_read_community" ON storage.objects;
CREATE POLICY "storage_public_read_community" ON storage.objects
  FOR SELECT
  USING (bucket_id IN ('avatars', 'used-games', 'event-banners'));

DROP POLICY IF EXISTS "storage_authenticated_upload_own_folder" ON storage.objects;
CREATE POLICY "storage_authenticated_upload_own_folder" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id IN ('avatars', 'used-games', 'event-banners')
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
  );

DROP POLICY IF EXISTS "storage_authenticated_update_own_folder" ON storage.objects;
CREATE POLICY "storage_authenticated_update_own_folder" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id IN ('avatars', 'used-games', 'event-banners')
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
  )
  WITH CHECK (
    bucket_id IN ('avatars', 'used-games', 'event-banners')
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
  );

DROP POLICY IF EXISTS "storage_authenticated_delete_own_folder" ON storage.objects;
CREATE POLICY "storage_authenticated_delete_own_folder" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id IN ('avatars', 'used-games', 'event-banners')
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
  );
