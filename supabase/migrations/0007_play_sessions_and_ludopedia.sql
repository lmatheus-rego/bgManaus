-- =============================================================================
-- Mesa Aberta Manaus — Migration 0007: Diário de Partidas (Timer) & Ludopedia
-- =============================================================================
-- Adiciona registro de partidas com cronômetro (estilo Ludohall) e suporte a
-- conexão OAuth oficial da Ludopedia para sincronização de coleção.
-- Idempotente: segura para reexecução no SQL Editor do Supabase.

-- -----------------------------------------------------------------------------
-- 1. DIÁRIO DE PARTIDAS (play_sessions)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.play_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recorded_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  game_id UUID NOT NULL REFERENCES public.games(id) ON DELETE CASCADE,
  table_id UUID REFERENCES public.game_tables(id) ON DELETE SET NULL,
  played_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  started_at TIMESTAMPTZ,
  ended_at TIMESTAMPTZ,
  duration_seconds INTEGER NOT NULL DEFAULT 0 CHECK (duration_seconds >= 0),
  neighborhood TEXT,
  location_name TEXT,
  is_cooperative BOOLEAN NOT NULL DEFAULT FALSE,
  coop_won BOOLEAN,
  rating SMALLINT CHECK (rating IS NULL OR (rating >= 1 AND rating <= 5)),
  notes TEXT,
  is_public BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_play_sessions_recorded_by_played_at
  ON public.play_sessions (recorded_by, played_at DESC);

CREATE INDEX IF NOT EXISTS idx_play_sessions_game_id_played_at
  ON public.play_sessions (game_id, played_at DESC);

CREATE INDEX IF NOT EXISTS idx_play_sessions_public_played_at
  ON public.play_sessions (is_public, played_at DESC);

ALTER TABLE public.play_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "play_sessions_select_policy" ON public.play_sessions;
CREATE POLICY "play_sessions_select_policy" ON public.play_sessions
  FOR SELECT
  USING (is_public = TRUE OR auth.uid() = recorded_by);

DROP POLICY IF EXISTS "play_sessions_insert_own" ON public.play_sessions;
CREATE POLICY "play_sessions_insert_own" ON public.play_sessions
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = recorded_by);

DROP POLICY IF EXISTS "play_sessions_update_own" ON public.play_sessions;
CREATE POLICY "play_sessions_update_own" ON public.play_sessions
  FOR UPDATE TO authenticated
  USING (auth.uid() = recorded_by)
  WITH CHECK (auth.uid() = recorded_by);

DROP POLICY IF EXISTS "play_sessions_delete_own" ON public.play_sessions;
CREATE POLICY "play_sessions_delete_own" ON public.play_sessions
  FOR DELETE TO authenticated
  USING (auth.uid() = recorded_by);

GRANT SELECT ON public.play_sessions TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.play_sessions TO authenticated;
GRANT ALL PRIVILEGES ON public.play_sessions TO service_role;

-- -----------------------------------------------------------------------------
-- 2. JOGADORES E PLACAR DA PARTIDA (play_session_players)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.play_session_players (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.play_sessions(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  player_name TEXT NOT NULL,
  score NUMERIC(10, 2),
  is_winner BOOLEAN NOT NULL DEFAULT FALSE,
  is_new_player BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_play_session_players_session_id
  ON public.play_session_players (session_id);

CREATE INDEX IF NOT EXISTS idx_play_session_players_user_id
  ON public.play_session_players (user_id);

ALTER TABLE public.play_session_players ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "play_session_players_select_policy" ON public.play_session_players;
CREATE POLICY "play_session_players_select_policy" ON public.play_session_players
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.play_sessions s
      WHERE s.id = session_id
        AND (s.is_public = TRUE OR s.recorded_by = auth.uid())
    )
  );

DROP POLICY IF EXISTS "play_session_players_insert_own" ON public.play_session_players;
CREATE POLICY "play_session_players_insert_own" ON public.play_session_players
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.play_sessions s
      WHERE s.id = session_id
        AND s.recorded_by = auth.uid()
    )
  );

DROP POLICY IF EXISTS "play_session_players_update_own" ON public.play_session_players;
CREATE POLICY "play_session_players_update_own" ON public.play_session_players
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.play_sessions s
      WHERE s.id = session_id
        AND s.recorded_by = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.play_sessions s
      WHERE s.id = session_id
        AND s.recorded_by = auth.uid()
    )
  );

DROP POLICY IF EXISTS "play_session_players_delete_own" ON public.play_session_players;
CREATE POLICY "play_session_players_delete_own" ON public.play_session_players
  FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.play_sessions s
      WHERE s.id = session_id
        AND s.recorded_by = auth.uid()
    )
  );

GRANT SELECT ON public.play_session_players TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.play_session_players TO authenticated;
GRANT ALL PRIVILEGES ON public.play_session_players TO service_role;

-- -----------------------------------------------------------------------------
-- 3. CONEXÃO OAUTH LUDOPEDIA POR JOGADOR (user_ludopedia_connections)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_ludopedia_connections (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  ludopedia_user_id TEXT,
  ludopedia_username TEXT,
  access_token TEXT NOT NULL,
  connected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_synced_at TIMESTAMPTZ
);

ALTER TABLE public.user_ludopedia_connections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "user_ludopedia_connections_own_all" ON public.user_ludopedia_connections;
CREATE POLICY "user_ludopedia_connections_own_all" ON public.user_ludopedia_connections
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

REVOKE ALL ON public.user_ludopedia_connections FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_ludopedia_connections TO authenticated;
GRANT ALL PRIVILEGES ON public.user_ludopedia_connections TO service_role;
