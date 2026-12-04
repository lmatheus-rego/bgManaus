export const MANAUS_NEIGHBORHOODS = [
  "Adrianópolis",
  "Parque 10",
  "Cidade Nova",
  "Ponta Negra",
  "Aleixo",
  "Vieiralves",
  "Flores",
  "Centro",
  "Compensa",
  "Dom Pedro",
  "Chapada",
  "São Jorge",
  "Tarumã",
  "Coroado",
  "Japiim",
  "Cachoeirinha",
  "Outros",
] as const;

export type ManausNeighborhood = (typeof MANAUS_NEIGHBORHOODS)[number];

/**
 * Colunas públicas seguras da tabela `game_tables`.
 * NUNCA use `.select('*')` em `game_tables`, pois o SELECT na coluna
 * `full_address` é revogado para `anon` e `authenticated`.
 * Use a RPC `get_table_address(p_table_id)` para obter o endereço exato.
 */
export const GAME_TABLE_SAFE_COLUMNS =
  "id, host_id, title, description, scheduled_at, estimated_duration_minutes, max_players, difficulty, neighborhood, status, created_at" as const;

export const DIFFICULTY_OPTIONS = [
  { value: "light", label: "Leve", description: "Jogos rápidos, familiares e fáceis de aprender" },
  { value: "medium", label: "Médio", description: "Estratégia moderada, 45–90 min" },
  { value: "heavy", label: "Pesado", description: "Jogos densos, regras avançadas e partidas longas" },
] as const;

export const DIFFICULTY_LABELS: Record<"light" | "medium" | "heavy", string> = {
  light: "Leve",
  medium: "Médio",
  heavy: "Pesado",
};

export const TABLE_STATUS_LABELS: Record<"open" | "full" | "cancelled" | "finished", string> = {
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

export const LISTING_TYPE_LABELS: Record<"none" | "sale" | "trade" | "both", string> = {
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

export const MECHANICS_OPTIONS = [
  "Alocação de Trabalhadores",
  "Construção de Baralho",
  "Controle de Área",
  "Cooperativo",
  "Dedução Social",
  "Draft de Cartas",
  "Gestão de Mão",
  "Gestão de Recursos",
  "Leilão",
  "Movimento em Grade",
  "Rolagem de Dados",
  "Seleção de Ações",
  "Tile Placement",
  "Vaza / Truco",
] as const;

export const STYLES_OPTIONS = [
  "Eurogame",
  "Ameritrash",
  "Party Game",
  "Familiar",
  "Abstrato",
  "Wargame",
  "Deckbuilder",
  "Dungeon Crawler",
  "Solo",
  "Card Game",
] as const;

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

export function formatBRL(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "A combinar";
  }
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}
