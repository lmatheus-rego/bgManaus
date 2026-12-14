/**
 * Lista oficial completa dos 63 bairros de Manaus/AM (IMPLURB / IBGE) + "Outros".
 * Agrupamento por zonas disponível em MANAUS_ZONES_AND_NEIGHBORHOODS.
 */
export const MANAUS_ZONES_AND_NEIGHBORHOODS = [
  {
    zone: "Zona Centro-Sul",
    neighborhoods: [
      "Adrianópolis",
      "Aleixo",
      "Chapada",
      "Flores",
      "Nossa Senhora das Graças",
      "Parque 10 de Novembro",
    ],
  },
  {
    zone: "Zona Centro-Oeste",
    neighborhoods: [
      "Alvorada",
      "Da Paz",
      "Dom Pedro I",
      "Nova Esperança",
      "Planalto",
      "Redenção",
      "São Geraldo",
    ],
  },
  {
    zone: "Zona Sul",
    neighborhoods: [
      "Betânia",
      "Cachoeirinha",
      "Centro",
      "Colônia Oliveira Machado",
      "Crespo",
      "Distrito Industrial I",
      "Educandos",
      "Japiim",
      "Morro da Liberdade",
      "Nossa Senhora Aparecida",
      "Petrópolis",
      "Praça 14 de Janeiro",
      "Presidente Vargas",
      "Raiz",
      "Santa Luzia",
      "São Francisco",
      "São Lázaro",
      "Vila Buriti",
    ],
  },
  {
    zone: "Zona Oeste",
    neighborhoods: [
      "Compensa",
      "Glória",
      "Lírio do Vale",
      "Ponta Negra",
      "Santo Agostinho",
      "Santo Antônio",
      "São Jorge",
      "São Raimundo",
      "Tarumã",
      "Tarumã-Açú",
      "Vila da Prata",
    ],
  },
  {
    zone: "Zona Norte",
    neighborhoods: [
      "Cidade de Deus",
      "Cidade Nova",
      "Colônia Santo Antônio",
      "Colônia Terra Nova",
      "Lago Azul",
      "Monte das Oliveiras",
      "Nova Cidade",
      "Novo Aleixo",
      "Novo Israel",
      "Santa Etelvina",
    ],
  },
  {
    zone: "Zona Leste",
    neighborhoods: [
      "Armando Mendes",
      "Colônia Antônio Aleixo",
      "Coroado",
      "Distrito Industrial II",
      "Gilberto Mestrinho",
      "Jorge Teixeira",
      "Mauazinho",
      "Puraquequara",
      "São José Operário",
      "Tancredo Neves",
      "Zumbi dos Palmares",
    ],
  },
] as const;

export const MANAUS_NEIGHBORHOODS = [
  // Zona Centro-Sul (6)
  "Adrianópolis",
  "Aleixo",
  "Chapada",
  "Flores",
  "Nossa Senhora das Graças",
  "Parque 10 de Novembro",
  // Zona Centro-Oeste (7)
  "Alvorada",
  "Da Paz",
  "Dom Pedro I",
  "Nova Esperança",
  "Planalto",
  "Redenção",
  "São Geraldo",
  // Zona Sul (18)
  "Betânia",
  "Cachoeirinha",
  "Centro",
  "Colônia Oliveira Machado",
  "Crespo",
  "Distrito Industrial I",
  "Educandos",
  "Japiim",
  "Morro da Liberdade",
  "Nossa Senhora Aparecida",
  "Petrópolis",
  "Praça 14 de Janeiro",
  "Presidente Vargas",
  "Raiz",
  "Santa Luzia",
  "São Francisco",
  "São Lázaro",
  "Vila Buriti",
  // Zona Oeste (11)
  "Compensa",
  "Glória",
  "Lírio do Vale",
  "Ponta Negra",
  "Santo Agostinho",
  "Santo Antônio",
  "São Jorge",
  "São Raimundo",
  "Tarumã",
  "Tarumã-Açú",
  "Vila da Prata",
  // Zona Norte (10)
  "Cidade de Deus",
  "Cidade Nova",
  "Colônia Santo Antônio",
  "Colônia Terra Nova",
  "Lago Azul",
  "Monte das Oliveiras",
  "Nova Cidade",
  "Novo Aleixo",
  "Novo Israel",
  "Santa Etelvina",
  // Zona Leste (11)
  "Armando Mendes",
  "Colônia Antônio Aleixo",
  "Coroado",
  "Distrito Industrial II",
  "Gilberto Mestrinho",
  "Jorge Teixeira",
  "Mauazinho",
  "Puraquequara",
  "São José Operário",
  "Tancredo Neves",
  "Zumbi dos Palmares",
  // Fallback
  "Outros",
] as const;

export type ManausNeighborhood = (typeof MANAUS_NEIGHBORHOODS)[number];

/**
 * Aliases legados (da v1) para compatibilidade com registros antigos no banco.
 */
export const NEIGHBORHOOD_ALIASES: Record<string, ManausNeighborhood> = {
  "Parque 10": "Parque 10 de Novembro",
  "Dom Pedro": "Dom Pedro I",
  Vieiralves: "Nossa Senhora das Graças",
};

export const TABLE_LOCATION_TBD = "A definir" as const;

export function isTableLocationTbd(
  neighborhood: string | null | undefined
): boolean {
  const trimmed = (neighborhood ?? "").trim().toLowerCase();
  return (
    trimmed === "" ||
    trimmed === "a definir" ||
    trimmed === "local a definir" ||
    trimmed === "endereço a definir" ||
    trimmed === "endereco a definir"
  );
}

export function normalizeNeighborhood(value: string | null | undefined): string {
  if (!value) return "Outros";
  const trimmed = value.trim();
  if (isTableLocationTbd(trimmed)) {
    return TABLE_LOCATION_TBD;
  }
  if (trimmed in NEIGHBORHOOD_ALIASES) {
    return NEIGHBORHOOD_ALIASES[trimmed];
  }
  return trimmed;
}

export function isValidManausNeighborhood(value: string): boolean {
  return (
    (MANAUS_NEIGHBORHOODS as readonly string[]).includes(value) ||
    value in NEIGHBORHOOD_ALIASES
  );
}

export function getManausZone(neighborhood: string | null | undefined): string | null {
  const normalized = normalizeNeighborhood(neighborhood);
  const found = MANAUS_ZONES_AND_NEIGHBORHOODS.find((group) =>
    (group.neighborhoods as readonly string[]).includes(normalized)
  );
  return found?.zone ?? null;
}

/**
 * Coordenadas geográficas aproximadas (lat, lng) dos 63 bairros de Manaus
 * para plotagem no mapa comunitário sem expor endereços privados.
 */
export const MANAUS_CENTER_COORDS: { lat: number; lng: number } = {
  lat: -3.1019,
  lng: -60.025,
};

export const MANAUS_NEIGHBORHOOD_COORDS: Record<
  string,
  { lat: number; lng: number }
> = {
  Adrianópolis: { lat: -3.1032, lng: -60.0114 },
  Aleixo: { lat: -3.0856, lng: -59.9885 },
  Chapada: { lat: -3.0956, lng: -60.0246 },
  Flores: { lat: -3.0638, lng: -60.0085 },
  "Nossa Senhora das Graças": { lat: -3.1074, lng: -60.0211 },
  "Parque 10 de Novembro": { lat: -3.0796, lng: -60.0075 },
  Alvorada: { lat: -3.0764, lng: -60.0484 },
  "Da Paz": { lat: -3.0589, lng: -60.0442 },
  "Dom Pedro I": { lat: -3.0872, lng: -60.0402 },
  "Nova Esperança": { lat: -3.0908, lng: -60.0568 },
  Planalto: { lat: -3.0674, lng: -60.0598 },
  Redenção: { lat: -3.0537, lng: -60.0569 },
  "São Geraldo": { lat: -3.1112, lng: -60.0289 },
  Betânia: { lat: -3.1338, lng: -59.9975 },
  Cachoeirinha: { lat: -3.1244, lng: -60.0094 },
  Centro: { lat: -3.1319, lng: -60.0235 },
  "Colônia Oliveira Machado": { lat: -3.1489, lng: -60.0145 },
  Crespo: { lat: -3.1394, lng: -59.9912 },
  "Distrito Industrial I": { lat: -3.1282, lng: -59.9695 },
  Educandos: { lat: -3.1445, lng: -60.0124 },
  Japiim: { lat: -3.1142, lng: -59.9889 },
  "Morro da Liberdade": { lat: -3.1422, lng: -60.0045 },
  "Nossa Senhora Aparecida": { lat: -3.1335, lng: -60.0322 },
  Petrópolis: { lat: -3.1128, lng: -59.9978 },
  "Praça 14 de Janeiro": { lat: -3.1235, lng: -60.0148 },
  "Presidente Vargas": { lat: -3.1274, lng: -60.0228 },
  Raiz: { lat: -3.1268, lng: -59.9985 },
  "Santa Luzia": { lat: -3.1448, lng: -60.0021 },
  "São Francisco": { lat: -3.1124, lng: -60.0048 },
  "São Lázaro": { lat: -3.1432, lng: -59.9938 },
  "Vila Buriti": { lat: -3.1518, lng: -59.9742 },
  Compensa: { lat: -3.1086, lng: -60.0574 },
  Glória: { lat: -3.1194, lng: -60.0432 },
  "Lírio do Vale": { lat: -3.0812, lng: -60.0689 },
  "Ponta Negra": { lat: -3.0685, lng: -60.0954 },
  "Santo Agostinho": { lat: -3.0912, lng: -60.0752 },
  "Santo Antônio": { lat: -3.1145, lng: -60.0412 },
  "São Jorge": { lat: -3.1052, lng: -60.0428 },
  "São Raimundo": { lat: -3.1232, lng: -60.0405 },
  Tarumã: { lat: -3.0218, lng: -60.0642 },
  "Tarumã-Açú": { lat: -2.9964, lng: -60.0885 },
  "Vila da Prata": { lat: -3.1156, lng: -60.0492 },
  "Cidade de Deus": { lat: -3.0258, lng: -59.9382 },
  "Cidade Nova": { lat: -3.0308, lng: -59.9765 },
  "Colônia Santo Antônio": { lat: -3.0442, lng: -60.0124 },
  "Colônia Terra Nova": { lat: -3.0124, lng: -60.0156 },
  "Lago Azul": { lat: -2.9942, lng: -60.0028 },
  "Monte das Oliveiras": { lat: -3.0195, lng: -60.0038 },
  "Nova Cidade": { lat: -3.0056, lng: -59.9735 },
  "Novo Aleixo": { lat: -3.0588, lng: -59.9698 },
  "Novo Israel": { lat: -3.0256, lng: -60.0268 },
  "Santa Etelvina": { lat: -2.9968, lng: -60.0214 },
  "Armando Mendes": { lat: -3.0928, lng: -59.9462 },
  "Colônia Antônio Aleixo": { lat: -3.0958, lng: -59.9082 },
  Coroado: { lat: -3.0894, lng: -59.9692 },
  "Distrito Industrial II": { lat: -3.0968, lng: -59.9278 },
  "Gilberto Mestrinho": { lat: -3.0632, lng: -59.9412 },
  "Jorge Teixeira": { lat: -3.0504, lng: -59.9345 },
  Mauazinho: { lat: -3.1338, lng: -59.9372 },
  Puraquequara: { lat: -3.0902, lng: -59.8695 },
  "São José Operário": { lat: -3.0764, lng: -59.9488 },
  "Tancredo Neves": { lat: -3.0532, lng: -59.9532 },
  "Zumbi dos Palmares": { lat: -3.0828, lng: -59.9548 },
  // Aliases e fallback
  "Parque 10": { lat: -3.0796, lng: -60.0075 },
  "Dom Pedro": { lat: -3.0872, lng: -60.0402 },
  Vieiralves: { lat: -3.1058, lng: -60.0202 },
  Outros: MANAUS_CENTER_COORDS,
};

export function getNeighborhoodCoords(neighborhood: string): {
  lat: number;
  lng: number;
} {
  const normalized = normalizeNeighborhood(neighborhood);
  return (
    MANAUS_NEIGHBORHOOD_COORDS[normalized] ??
    MANAUS_NEIGHBORHOOD_COORDS[neighborhood] ??
    MANAUS_CENTER_COORDS
  );
}

/**
 * Colunas públicas seguras da tabela `game_tables`.
 * NUNCA use `.select('*')` em `game_tables`, pois o SELECT na coluna
 * `full_address` é revogado para `anon` e `authenticated`.
 * Use a RPC `get_table_address(p_table_id)` para obter o endereço exato.
 */
export const GAME_TABLE_BASE_COLUMNS =
  "id, host_id, title, description, scheduled_at, estimated_duration_minutes, max_players, difficulty, neighborhood, status, created_at" as const;

export const GAME_TABLE_SAFE_COLUMNS =
  "id, host_id, title, description, scheduled_at, estimated_duration_minutes, max_players, difficulty, neighborhood, status, address_visibility, public_address, latitude, longitude, created_at" as const;

export const TABLE_DATE_TBD_SENTINEL = "2099-12-31T23:59:00.000Z" as const;

export function isTableDateTbd(table: {
  scheduled_at: string | null | undefined;
  date_tbd?: boolean | null;
}): boolean {
  if (table.date_tbd) return true;
  if (!table.scheduled_at) return true;
  const ms = new Date(table.scheduled_at).getTime();
  if (Number.isNaN(ms)) return true;
  return new Date(ms).getUTCFullYear() >= 2099;
}

export function isTablePastOrExpired(table: {
  scheduled_at: string | null | undefined;
  date_tbd?: boolean | null;
  status?: string | null;
}): boolean {
  if (table.status === "finished" || table.status === "cancelled") {
    return true;
  }
  if (isTableDateTbd(table) || !table.scheduled_at) {
    return false;
  }
  const scheduledDate = new Date(table.scheduled_at);
  const scheduledMs = scheduledDate.getTime();
  if (Number.isNaN(scheduledMs)) {
    return false;
  }

  const manausDayFormatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Manaus",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const scheduledDayManaus = manausDayFormatter.format(scheduledDate);
  const todayManaus = manausDayFormatter.format(new Date());

  return scheduledDayManaus < todayManaus || scheduledMs < Date.now();
}

export const TABLE_CATEGORY_OPTIONS = [
  { value: "boardgame", label: "Board Game" },
  { value: "rpg", label: "RPG de Mesa" },
  { value: "both", label: "Board Game & RPG" },
] as const;

export const TABLE_CATEGORY_LABELS: Record<
  "boardgame" | "rpg" | "both",
  string
> = {
  boardgame: "Board Game",
  rpg: "RPG de Mesa",
  both: "Board Game & RPG",
};

export const ADDRESS_VISIBILITY_OPTIONS = [
  {
    value: "approved",
    label: "Endereço exato só para aprovados",
    description:
      "Visitantes veem apenas o bairro. Jogadores confirmados recebem o endereço completo.",
  },
  {
    value: "neighborhood_only",
    label: "Mostrar apenas o bairro",
    description:
      "Somente o bairro fica visível na mesa. Você combina o local exato no chat depois.",
  },
  {
    value: "public",
    label: "Mostrar endereço exato publicamente",
    description:
      "Ideal para luderias, cafés, shoppings e espaços públicos em Manaus.",
  },
] as const;

export const ADDRESS_VISIBILITY_LABELS: Record<
  "public" | "approved" | "neighborhood_only",
  string
> = {
  public: "Endereço público",
  approved: "Visível após aprovação",
  neighborhood_only: "Apenas o bairro",
};

export const DIFFICULTY_OPTIONS = [
  {
    value: "light",
    label: "Leve",
    description: "Jogos rápidos, familiares e fáceis de aprender",
  },
  {
    value: "medium",
    label: "Médio",
    description: "Estratégia moderada, 45–90 min",
  },
  {
    value: "heavy",
    label: "Pesado",
    description: "Jogos densos, regras avançadas e partidas longas",
  },
] as const;

export const DIFFICULTY_LABELS: Record<"light" | "medium" | "heavy", string> = {
  light: "Leve",
  medium: "Médio",
  heavy: "Pesado",
};

export const TABLE_STATUS_LABELS: Record<
  "open" | "full" | "cancelled" | "finished",
  string
> = {
  open: "Vagas Abertas",
  full: "Lotada",
  cancelled: "Cancelada",
  finished: "Finalizada",
};

export const LISTING_TYPE_OPTIONS = [
  { value: "sale", label: "Venda" },
  { value: "trade", label: "Troca" },
  { value: "both", label: "Venda ou Troca" },
] as const;

export const LISTING_TYPE_LABELS: Record<
  "none" | "sale" | "trade" | "both",
  string
> = {
  none: "Não anunciado",
  sale: "Venda",
  trade: "Troca",
  both: "Venda ou Troca",
};

export const GAME_CONDITIONS = [
  "Lacrado",
  "Como novo",
  "Muito bom",
  "Bom",
  "Com marcas de uso",
] as const;

export const VERSATILE_PREFERENCE = "Versátil (Joga de tudo)" as const;

export const MECHANICS_OPTIONS = [
  VERSATILE_PREFERENCE,
  "Estratégia & Recursos",
  "Cooperativo",
  "Cartas & Baralho",
  "Dedução & Blefe",
  "Controle de Área",
  "Dados & Sorte",
  "Negociação & Leilão",
  "Investigação & Narrativa",
  "Roleplay & RPG",
] as const;

export const STYLES_OPTIONS = [
  VERSATILE_PREFERENCE,
  "Eurogame (Estratégia)",
  "Temático / Ameritrash",
  "Familiar & Party",
  "RPG de Mesa",
  "Cooperativo",
  "Card Game / Deckbuilder",
  "Dungeon Crawler",
  "Abstrato & Rápido",
  "Wargame & Conflito",
  "Solo",
] as const;

export const HOBBY_TIME_OPTIONS = [
  "Iniciante (menos de 1 ano)",
  "1 a 3 anos",
  "3 a 5 anos",
  "5 a 10 anos",
  "Veterano (mais de 10 anos)",
] as const;

export const WEEKDAYS_PT = [
  "Segunda",
  "Terça",
  "Quarta",
  "Quinta",
  "Sexta",
  "Sábado",
  "Domingo",
] as const;

export const DAY_PERIODS_PT = [
  "Manhã",
  "Tarde",
  "Noite",
  "Madrugada",
] as const;

export const VENUE_SERVICES = [
  { value: "jogatina", label: "Espaço para Jogar / Luderia" },
  { value: "aluguel", label: "Aluguel de Jogos" },
  { value: "venda", label: "Venda de Jogos & RPG" },
  { value: "cardgame", label: "Card Games / TCG" },
  { value: "rpg", label: "Mesas de RPG" },
] as const;

export const VENUE_SERVICE_LABELS: Record<
  "venda" | "aluguel" | "jogatina" | "rpg" | "cardgame",
  string
> = {
  venda: "Venda de Jogos & RPG",
  aluguel: "Aluguel de Jogos",
  jogatina: "Espaço para Jogar",
  rpg: "Mesas de RPG",
  cardgame: "Card Games / TCG",
};

export const MONTHS_PT = [
  { value: 1, label: "Janeiro" },
  { value: 2, label: "Fevereiro" },
  { value: 3, label: "Março" },
  { value: 4, label: "Abril" },
  { value: 5, label: "Maio" },
  { value: 6, label: "Junho" },
  { value: 7, label: "Julho" },
  { value: 8, label: "Agosto" },
  { value: 9, label: "Setembro" },
  { value: 10, label: "Outubro" },
  { value: 11, label: "Novembro" },
  { value: 12, label: "Dezembro" },
] as const;

export function isLabgAdminRole(role: string | null | undefined): boolean {
  return role === "admin" || role === "labg_admin" || role === "organizer";
}

export function formatBRL(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "A combinar";
  }
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}
