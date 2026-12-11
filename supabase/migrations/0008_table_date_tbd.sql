-- =============================================================================
-- Mesa Aberta Manaus — Migration 0008: Mesas com "Data a definir"
-- =============================================================================
-- Permite criar mesas presenciais com data a definir (a combinar no chat).
-- Idempotente: segura para reexecução no SQL Editor do Supabase.

ALTER TABLE public.game_tables
  ADD COLUMN IF NOT EXISTS date_tbd BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.game_tables
  ALTER COLUMN scheduled_at DROP NOT NULL;
