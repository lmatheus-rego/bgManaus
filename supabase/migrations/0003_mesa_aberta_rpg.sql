-- =============================================================================
-- Mesa Aberta Manaus — Migration 0003: Suporte a RPG & Jogo em Aberto
-- =============================================================================

ALTER TABLE public.game_tables
  ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'boardgame',
  ADD COLUMN IF NOT EXISTS decide_on_spot BOOLEAN NOT NULL DEFAULT FALSE;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'game_tables_category_check'
  ) THEN
    ALTER TABLE public.game_tables
      ADD CONSTRAINT game_tables_category_check
      CHECK (category IN ('boardgame', 'rpg', 'both'));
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
  category,
  decide_on_spot,
  created_at
) ON public.game_tables TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.game_tables TO authenticated;

-- Seed de sistemas populares de RPG de Mesa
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
  ('seed:rpg-dnd5e', 'manual', 'Dungeons & Dragons 5ª Edição (RPG)', 'Dungeons & Dragons 5th Edition', 2.90, 180, 3, 7, ARRAY['Roleplay / Interpretação', 'Sistema D20', 'Cooperativo']),
  ('seed:rpg-tormenta20', 'manual', 'Tormenta20 (RPG)', 'Tormenta20', 2.85, 180, 3, 6, ARRAY['Roleplay / Interpretação', 'Sistema D20', 'Cooperativo']),
  ('seed:rpg-ordem-paranormal', 'manual', 'Ordem Paranormal RPG', 'Ordem Paranormal RPG', 2.60, 180, 3, 6, ARRAY['Roleplay / Interpretação', 'Investigação', 'Cooperativo']),
  ('seed:rpg-cthulhu', 'manual', 'Chamado de Cthulhu (RPG)', 'Call of Cthulhu 7th Edition', 2.75, 180, 2, 6, ARRAY['Roleplay / Interpretação', 'Investigação', 'Narrativa Compartilhada']),
  ('seed:rpg-pathfinder2e', 'manual', 'Pathfinder 2ª Edição (RPG)', 'Pathfinder 2nd Edition', 3.40, 200, 3, 6, ARRAY['Roleplay / Interpretação', 'Sistema D20', 'Combate Tático']),
  ('seed:rpg-vampiro', 'manual', 'Vampiro: A Máscara (RPG)', 'Vampire: The Masquerade 5th Edition', 2.70, 180, 3, 6, ARRAY['Roleplay / Interpretação', 'Narrativa Compartilhada']),
  ('seed:rpg-cyberpunk-red', 'manual', 'Cyberpunk RED (RPG)', 'Cyberpunk RED', 2.95, 180, 3, 6, ARRAY['Roleplay / Interpretação', 'Combate Tático']),
  ('seed:rpg-old-dragon-2', 'manual', 'Old Dragon 2ª Edição (RPG)', 'Old Dragon 2', 2.20, 150, 3, 7, ARRAY['Roleplay / Interpretação', 'Sistema D20', 'Cooperativo']),
  ('seed:rpg-3det-victory', 'manual', '3D&T Victory (RPG)', '3D&T Victory', 1.80, 120, 2, 6, ARRAY['Roleplay / Interpretação', 'Narrativa Compartilhada']),
  ('seed:rpg-savage-worlds', 'manual', 'Savage Worlds (RPG)', 'Savage Worlds Adventure Edition', 2.40, 150, 3, 6, ARRAY['Roleplay / Interpretação', 'Rolagem de Dados'])
ON CONFLICT (external_id) DO NOTHING;
