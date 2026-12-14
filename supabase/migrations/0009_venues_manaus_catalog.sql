-- =============================================================================
-- Mesa Aberta Manaus — Migration 0009: Catálogo de Lugares & Luderias em Manaus
-- Alimentação idempotente com deduplicação por handle do Instagram.
-- =============================================================================

WITH seed_venues(
  handle,
  name,
  description,
  services,
  neighborhood,
  address,
  latitude,
  longitude,
  phone_whatsapp,
  instagram_url,
  website_url,
  image_url
) AS (
  VALUES
    (
      'vezzodocesejogos',
      'VEZZO - Doces e Jogos de Tabuleiro',
      'Luderia e doceria em Manaus com acervo de jogos de tabuleiro modernos para jogar no local.',
      ARRAY['jogatina']::TEXT[],
      'Praça 14 de Janeiro',
      'Av. Visconde de Porto Alegre, 721',
      -3.1235,
      -60.0148,
      '92 9300-2819',
      'https://www.instagram.com/vezzodocesejogos',
      NULL,
      '/venues/vezzodocesejogos.jpg'
    ),
    (
      'playerfoodmanaus',
      'Player Food - Hamburgueria & Luderia',
      'Hamburgueria temática e luderia no Vieiralves com jogos de tabuleiro e ambiente climatizado.',
      ARRAY['jogatina']::TEXT[],
      'Nossa Senhora das Graças',
      'Rua Lápis Lazuli, 6 (próximo ao Vieiralves)',
      -3.1074,
      -60.0211,
      NULL,
      'https://www.instagram.com/playerfoodmanaus',
      'https://playerfood.com.br',
      '/venues/playerfoodmanaus.jpg'
    ),
    (
      'condes.burguer',
      'Conde''s Burguer',
      'Hamburgueria artesanal no Parque das Laranjeiras com jogos de tabuleiro para se divertir em grupo.',
      ARRAY['jogatina']::TEXT[],
      'Flores',
      'Rua Rondônia, 24 (próximo à Praça das Laranjeiras)',
      -3.0638,
      -60.0085,
      NULL,
      'https://www.instagram.com/condes.burguer',
      NULL,
      '/venues/condes.burguer.jpg'
    ),
    (
      'putiringajogos',
      'Putiringa Aluguel de Jogos de Tabuleiro Manaus',
      'Locação de jogos de tabuleiro modernos em Manaus para levar a diversão para casa.',
      ARRAY['aluguel']::TEXT[],
      'Cidade Nova',
      'Rua Macaia, 99',
      -3.0308,
      -59.9765,
      '92 98471-5818',
      'https://www.instagram.com/putiringajogos',
      'https://putiringa.rejoy.com.br',
      '/venues/putiringajogos.jpg'
    ),
    (
      'lagonerd',
      'Lago Nerd Luderia',
      'Luderia na Cidade Nova especializada em aluguel de jogos de tabuleiro, mesas no local e venda.',
      ARRAY['aluguel', 'jogatina', 'venda']::TEXT[],
      'Cidade Nova',
      'Rua Padre Monteiro de Noronha, 381 — Cond. Reserva da Cidade',
      -3.0308,
      -59.9765,
      '92 99498-9109',
      'https://www.instagram.com/lagonerd',
      'https://www.lagonerd.xyz',
      '/venues/lagonerd.jpg'
    ),
    (
      'tavernanerdshop',
      'Taverna Nerd Shop',
      'Loja e espaço geek em Manaus voltado para jogos de tabuleiro, RPG de mesa, card games e colecionáveis.',
      ARRAY['venda', 'jogatina', 'rpg', 'cardgame']::TEXT[],
      'Cachoeirinha',
      'Av. Presidente Castelo Branco, 1016',
      -3.1244,
      -60.0094,
      NULL,
      'https://www.instagram.com/tavernanerdshop',
      NULL,
      '/venues/tavernanerdshop.jpg'
    ),
    (
      'lojacalabouco',
      'Loja Calabouço',
      'Referência em Manaus para jogos de tabuleiro, RPG de mesa, card games colecionáveis e acessórios.',
      ARRAY['venda', 'jogatina', 'rpg', 'cardgame']::TEXT[],
      'Parque 10 de Novembro',
      'Rua 7 (Rua Amazonas Cavalcante), 21 — Quadra 7, Conj. Shangrilá IV',
      -3.0796,
      -60.0075,
      NULL,
      'https://www.instagram.com/lojacalabouco',
      NULL,
      '/venues/lojacalabouco.jpg'
    ),
    (
      'leitura.amazonas',
      'Livraria Leitura',
      'Livraria no Amazonas Shopping com seção dedicada a livros de RPG, jogos de tabuleiro e cultura geek.',
      ARRAY['venda', 'rpg']::TEXT[],
      'Chapada',
      'Amazonas Shopping — Av. Djalma Batista, 482, Loja 420 (Piso L2)',
      -3.0956,
      -60.0246,
      NULL,
      'https://www.instagram.com/leitura.amazonas',
      NULL,
      '/venues/leitura.amazonas.jpg'
    ),
    (
      'mercadiastore',
      'Mercadia Game Store',
      'Loja especializada em Card Games / TCG, torneios semanais e acessórios no Vieiralves.',
      ARRAY['venda', 'cardgame', 'jogatina']::TEXT[],
      'Nossa Senhora das Graças',
      'Rua Rio Jutaí, 90',
      -3.1074,
      -60.0211,
      '92 98431-3996',
      'https://www.instagram.com/mercadiastore',
      NULL,
      '/venues/mercadiastore.jpg'
    ),
    (
      'mimisoarenatcg',
      'Mimiso Arena Card Game',
      'Arena de Card Games e TCG no Parque 10 com venda de cartas, campeonatos e espaço para jogar.',
      ARRAY['venda', 'cardgame', 'jogatina']::TEXT[],
      'Parque 10 de Novembro',
      'Rua Beco São Pedro, 162 (próximo ao Passeio do Mindu)',
      -3.0796,
      -60.0075,
      NULL,
      'https://www.instagram.com/mimisoarenatcg',
      NULL,
      '/venues/mimisoarenatcg.jpg'
    ),
    (
      'oraculojogos',
      'Oráculo Tabletop Games Store',
      'Loja e espaço tabletop no Japiim com jogos de tabuleiro, RPG de mesa, card games e eventos.',
      ARRAY['venda', 'jogatina', 'rpg', 'cardgame']::TEXT[],
      'Japiim',
      'Rua Aluísio Brasil, 8B',
      -3.1142,
      -59.9889,
      NULL,
      'https://www.instagram.com/oraculojogos',
      NULL,
      '/venues/oraculojogos.jpg'
    ),
    (
      'loja_daisuki',
      'Loja Daisuki Card Game Shop Manaus',
      'Card Game Shop no Eldorado especializada em Pokémon, Magic, Yu-Gi-Oh! e torneios da comunidade.',
      ARRAY['venda', 'cardgame', 'jogatina']::TEXT[],
      'Parque 10 de Novembro',
      'Rua Wilson de Castro, 42 — Conj. Eldorado',
      -3.0796,
      -60.0075,
      NULL,
      'https://www.instagram.com/loja_daisuki',
      NULL,
      '/venues/loja_daisuki.jpg'
    ),
    (
      'cafecartoonanimation',
      'Café Cartoon Animation',
      'Café temático e espaço geek no Parque 10 ideal para encontros, jogos de mesa e eventos.',
      ARRAY['jogatina', 'venda']::TEXT[],
      'Parque 10 de Novembro',
      'Rua Francisco Filho, 841',
      -3.0796,
      -60.0075,
      '92 98134-8098',
      'https://www.instagram.com/cafecartoonanimation',
      NULL,
      '/venues/cafecartoonanimation.jpg'
    )
),
updated AS (
  UPDATE public.venues AS v
  SET
    name = CASE WHEN TRIM(v.name) = '' THEN s.name ELSE v.name END,
    services = s.services,
    neighborhood = s.neighborhood,
    address = COALESCE(NULLIF(TRIM(v.address), ''), s.address),
    latitude = COALESCE(v.latitude, s.latitude),
    longitude = COALESCE(v.longitude, s.longitude),
    phone_whatsapp = COALESCE(NULLIF(TRIM(v.phone_whatsapp), ''), s.phone_whatsapp),
    instagram_url = s.instagram_url,
    website_url = COALESCE(NULLIF(TRIM(v.website_url), ''), s.website_url),
    image_url = COALESCE(NULLIF(TRIM(v.image_url), ''), s.image_url),
    status = 'approved'
  FROM seed_venues AS s
  WHERE LOWER(
    REGEXP_REPLACE(
      REGEXP_REPLACE(COALESCE(v.instagram_url, ''), '^https?://(www\.)?instagram\.com/', '', 'i'),
      '[/?#].*$',
      ''
    )
  ) = s.handle
  RETURNING s.handle
)
INSERT INTO public.venues (
  name,
  description,
  services,
  neighborhood,
  address,
  latitude,
  longitude,
  phone_whatsapp,
  instagram_url,
  website_url,
  image_url,
  status
)
SELECT
  s.name,
  s.description,
  s.services,
  s.neighborhood,
  s.address,
  s.latitude,
  s.longitude,
  s.phone_whatsapp,
  s.instagram_url,
  s.website_url,
  s.image_url,
  'approved'
FROM seed_venues AS s
WHERE NOT EXISTS (
  SELECT 1
  FROM public.venues AS v
  WHERE LOWER(
    REGEXP_REPLACE(
      REGEXP_REPLACE(COALESCE(v.instagram_url, ''), '^https?://(www\.)?instagram\.com/', '', 'i'),
      '[/?#].*$',
      ''
    )
  ) = s.handle
);
