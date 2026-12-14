import {
  getManausZone,
  isTableDateTbd,
  isTableLocationTbd,
  isTablePastOrExpired,
  normalizeNeighborhood,
  VERSATILE_PREFERENCE,
} from "@/lib/constants/manaus";
import type { GameTableSafe, Profile } from "@/types/database";

export interface MatchGameItem {
  gameId: string;
  title: string;
  coverUrl: string | null;
  mechanics: string[];
  weight?: number | null;
  isOwned: boolean;
  wantToPlay: boolean;
  isFavorite: boolean;
}

export interface MatchPlayerInput {
  profile: Profile;
  games: MatchGameItem[];
}

export type SharedGameReason =
  | "they_own_you_want"
  | "you_own_they_want"
  | "both_want"
  | "both_owned";

export interface SharedGameMatch {
  gameId: string;
  title: string;
  coverUrl: string | null;
  reason: SharedGameReason;
}

export interface PlayerMatchResult {
  candidate: MatchPlayerInput;
  score: number;
  scheduleScore: number;
  tasteScore: number;
  gamesScore: number;
  sharedDays: string[];
  sharedPeriods: string[];
  sharedStyles: string[];
  sharedMechanics: string[];
  sharedGames: SharedGameMatch[];
  candidateStylesNormalized: string[];
  candidateMechanicsNormalized: string[];
  isCandidateVersatile: boolean;
  isMeVersatile: boolean;
  sameNeighborhood: boolean;
  sameZone: boolean;
  candidateZone: string | null;
  hasScheduleMatch: boolean;
  hasTasteMatch: boolean;
  hasGamesMatch: boolean;
}

export interface MatchTableGame {
  id: string;
  title: string;
  coverUrl: string | null;
  mechanics: string[];
  weight: number | null;
}

export interface MatchTableInput {
  table: GameTableSafe;
  hostName: string;
  hostUsername: string | null;
  hostAvatarUrl: string | null;
  hostAvatarPreset: string | null;
  occupiedSeats: number;
  games: MatchTableGame[];
}

export interface TableMatchResult {
  item: MatchTableInput;
  score: number;
  gameMatchScore: number;
  characteristicsScore: number;
  scheduleScore: number;
  matchedWantGames: string[];
  matchedOwnedGames: string[];
  matchedCharacteristics: string[];
  matchedDay: string | null;
  matchedPeriod: string | null;
  isDateTbd: boolean;
  sameNeighborhood: boolean;
  sameZone: boolean;
  tableZone: string | null;
  isMeVersatile: boolean;
}

const STYLE_LEGACY_MAP: Record<string, string> = {
  eurogame: "Eurogame (Estratégia)",
  ameritrash: "Temático / Ameritrash",
  "party game": "Familiar & Party",
  familiar: "Familiar & Party",
  "rpg de mesa": "RPG de Mesa",
  "one-shot rpg": "RPG de Mesa",
  "campanha de rpg": "RPG de Mesa",
  abstrato: "Abstrato & Rápido",
  wargame: "Wargame & Conflito",
  deckbuilder: "Card Game / Deckbuilder",
  "card game": "Card Game / Deckbuilder",
  "dungeon crawler": "Dungeon Crawler",
  solo: "Solo",
};

const MECHANIC_LEGACY_MAP: Record<string, string> = {
  "alocação de trabalhadores": "Estratégia & Recursos",
  "alocacao de trabalhadores": "Estratégia & Recursos",
  "worker placement": "Estratégia & Recursos",
  "gestão de recursos": "Estratégia & Recursos",
  "gestao de recursos": "Estratégia & Recursos",
  "resource management": "Estratégia & Recursos",
  "seleção de ações": "Estratégia & Recursos",
  "selecao de acoes": "Estratégia & Recursos",
  "action selection": "Estratégia & Recursos",
  "tile placement": "Estratégia & Recursos",
  "colocação de peças": "Estratégia & Recursos",
  "colocacao de pecas": "Estratégia & Recursos",
  "construção de baralho": "Cartas & Baralho",
  "construcao de baralho": "Cartas & Baralho",
  "deck building": "Cartas & Baralho",
  "deckbuilder": "Cartas & Baralho",
  "draft de cartas": "Cartas & Baralho",
  "card drafting": "Cartas & Baralho",
  "gestão de mão": "Cartas & Baralho",
  "gestao de mao": "Cartas & Baralho",
  "hand management": "Cartas & Baralho",
  "vaza / truco": "Cartas & Baralho",
  "trick-taking": "Cartas & Baralho",
  "controle de área": "Controle de Área",
  "controle de area": "Controle de Área",
  "area control": "Controle de Área",
  "movimento em grade": "Controle de Área",
  cooperativo: "Cooperativo",
  cooperative: "Cooperativo",
  "dedução social": "Dedução & Blefe",
  "deducao social": "Dedução & Blefe",
  "social deduction": "Dedução & Blefe",
  bluffing: "Dedução & Blefe",
  "rolagem de dados": "Dados & Sorte",
  "dice rolling": "Dados & Sorte",
  leilão: "Negociação & Leilão",
  leilao: "Negociação & Leilão",
  auction: "Negociação & Leilão",
  negociação: "Negociação & Leilão",
  negociacao: "Negociação & Leilão",
  trading: "Negociação & Leilão",
  negotiation: "Negociação & Leilão",
  investigação: "Investigação & Narrativa",
  investigacao: "Investigação & Narrativa",
  "narrativa compartilhada": "Investigação & Narrativa",
  storytelling: "Investigação & Narrativa",
  "roleplay / interpretação": "Roleplay & RPG",
  "roleplay / interpretacao": "Roleplay & RPG",
  "sistema d20": "Roleplay & RPG",
  roleplaying: "Roleplay & RPG",
};

function stripAccentsLower(val: string): string {
  return val
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function isVersatileEntry(val: string): boolean {
  return stripAccentsLower(val).startsWith("versatil");
}

export function normalizeStyleLabel(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (isVersatileEntry(trimmed)) return VERSATILE_PREFERENCE;
  const lower = trimmed.toLowerCase();
  return STYLE_LEGACY_MAP[lower] ?? trimmed;
}

export function normalizeMechanicLabel(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (isVersatileEntry(trimmed)) return VERSATILE_PREFERENCE;
  const lower = trimmed.toLowerCase();
  return (
    MECHANIC_LEGACY_MAP[lower] ??
    MECHANIC_LEGACY_MAP[stripAccentsLower(trimmed)] ??
    trimmed
  );
}

function uniqueNormalized(
  list: string[] | null | undefined,
  normalizer: (val: string) => string
): string[] {
  if (!Array.isArray(list)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of list) {
    const normalized = normalizer(item);
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    result.push(normalized);
  }
  return result;
}

function extractWantToPlayMechanics(games: MatchGameItem[]): string[] {
  const allRaw: string[] = [];
  for (const g of games) {
    if (!g.wantToPlay) continue;
    for (const m of g.mechanics ?? []) {
      allRaw.push(m);
    }
  }
  return uniqueNormalized(allRaw, normalizeMechanicLabel);
}

const REASON_PRIORITY: Record<SharedGameReason, number> = {
  they_own_you_want: 4,
  you_own_they_want: 3,
  both_want: 2,
  both_owned: 1,
};

export function rankPlayerMatches(
  me: MatchPlayerInput,
  candidates: MatchPlayerInput[]
): PlayerMatchResult[] {
  const myDays = me.profile.availability_days ?? [];
  const myPeriods = me.profile.availability_periods ?? [];
  const myStyles = uniqueNormalized(
    me.profile.favorite_styles,
    normalizeStyleLabel
  );
  const myProfileMechanics = uniqueNormalized(
    me.profile.favorite_mechanics,
    normalizeMechanicLabel
  );
  const myWantGameMechanics = extractWantToPlayMechanics(me.games);
  const myMechanics = Array.from(
    new Set([...myProfileMechanics, ...myWantGameMechanics])
  );

  const isMeVersatile =
    myStyles.includes(VERSATILE_PREFERENCE) ||
    myProfileMechanics.includes(VERSATILE_PREFERENCE);

  const myNeighborhood = normalizeNeighborhood(me.profile.neighborhood);
  const myZone = getManausZone(myNeighborhood);

  const myGamesById = new Map(me.games.map((g) => [g.gameId, g]));

  const results: PlayerMatchResult[] = candidates
    .filter((candidate) => candidate.profile.id !== me.profile.id)
    .map((candidate) => {
      const candDays = candidate.profile.availability_days ?? [];
      const candPeriods = candidate.profile.availability_periods ?? [];
      const candStyles = uniqueNormalized(
        candidate.profile.favorite_styles,
        normalizeStyleLabel
      );
      const candProfileMechanics = uniqueNormalized(
        candidate.profile.favorite_mechanics,
        normalizeMechanicLabel
      );
      const candWantGameMechanics = extractWantToPlayMechanics(candidate.games);
      const candMechanics = Array.from(
        new Set([...candProfileMechanics, ...candWantGameMechanics])
      );

      const isCandidateVersatile =
        candStyles.includes(VERSATILE_PREFERENCE) ||
        candProfileMechanics.includes(VERSATILE_PREFERENCE);

      // 1. Horários & Dias coincidentes (Peso 40%)
      const sharedDays = myDays.filter((d) => candDays.includes(d));
      const sharedPeriods = myPeriods.filter((p) => candPeriods.includes(p));

      let scheduleScore = 0;
      if (sharedDays.length > 0 && sharedPeriods.length > 0) {
        const dayRatio =
          myDays.length > 0
            ? Math.min(1, sharedDays.length / Math.min(myDays.length, 3))
            : 0.5;
        const periodRatio =
          myPeriods.length > 0
            ? Math.min(1, sharedPeriods.length / Math.min(myPeriods.length, 2))
            : 0.5;
        scheduleScore = Math.round(50 + dayRatio * 30 + periodRatio * 20);
      } else if (sharedDays.length > 0) {
        scheduleScore = Math.min(60, 28 + sharedDays.length * 10);
      } else if (sharedPeriods.length > 0) {
        scheduleScore = Math.min(45, 22 + sharedPeriods.length * 10);
      }

      const hasScheduleMatch =
        sharedDays.length > 0 || sharedPeriods.length > 0;

      // 2. Temática & Mecânicas (Perfil + Mecânicas dos Jogos "Quero Jogar") (Peso 35%)
      const sharedStyles = myStyles.filter(
        (s) => s !== VERSATILE_PREFERENCE && candStyles.includes(s)
      );
      const sharedMechanics = myMechanics.filter(
        (m) => m !== VERSATILE_PREFERENCE && candMechanics.includes(m)
      );

      const specificSharedCount = sharedStyles.length + sharedMechanics.length;
      const mySpecificTotal =
        myStyles.filter((s) => s !== VERSATILE_PREFERENCE).length +
        myMechanics.filter((m) => m !== VERSATILE_PREFERENCE).length;

      let tasteScore = 0;
      if (isMeVersatile && isCandidateVersatile) {
        tasteScore = 100;
      } else if (isMeVersatile || isCandidateVersatile) {
        tasteScore = Math.min(100, 85 + specificSharedCount * 5);
      } else if (specificSharedCount > 0) {
        const denom = Math.max(1, Math.min(4, mySpecificTotal || 3));
        const ratio = Math.min(1, specificSharedCount / denom);
        tasteScore = Math.round(40 + ratio * 60);
      }

      const hasTasteMatch =
        isMeVersatile || isCandidateVersatile || specificSharedCount > 0;

      // 3. Jogos em comum na Ludoteca (foco em Quero Jogar + Coleção) (Peso 25%)
      const sharedGames: SharedGameMatch[] = [];
      let dreamMatchCount = 0;

      for (const candGame of candidate.games) {
        const myGame = myGamesById.get(candGame.gameId);
        if (!myGame) continue;

        let reason: SharedGameReason | null = null;
        if (candGame.isOwned && myGame.wantToPlay) {
          reason = "they_own_you_want";
          dreamMatchCount += 1;
        } else if (myGame.isOwned && candGame.wantToPlay) {
          reason = "you_own_they_want";
          dreamMatchCount += 1;
        } else if (myGame.wantToPlay && candGame.wantToPlay) {
          reason = "both_want";
        } else if (myGame.isOwned && candGame.isOwned) {
          reason = "both_owned";
        }

        if (reason) {
          sharedGames.push({
            gameId: candGame.gameId,
            title: candGame.title,
            coverUrl: candGame.coverUrl,
            reason,
          });
        }
      }

      sharedGames.sort(
        (a, b) => REASON_PRIORITY[b.reason] - REASON_PRIORITY[a.reason]
      );

      let gamesScore = 0;
      if (sharedGames.length > 0) {
        const base =
          sharedGames.length >= 4
            ? 90
            : sharedGames.length === 3
              ? 80
              : sharedGames.length === 2
                ? 68
                : 52;
        gamesScore = Math.min(100, base + Math.min(15, dreamMatchCount * 8));
      }

      const hasGamesMatch = sharedGames.length > 0;

      // 4. Proximidade em Manaus
      const candNeighborhood = normalizeNeighborhood(
        candidate.profile.neighborhood
      );
      const candZone = getManausZone(candNeighborhood);
      const sameNeighborhood =
        myNeighborhood !== "Outros" && myNeighborhood === candNeighborhood;
      const sameZone = Boolean(myZone && candZone && myZone === candZone);
      const locationBonus = sameNeighborhood ? 5 : sameZone ? 2 : 0;

      const rawWeighted =
        scheduleScore * 0.4 +
        tasteScore * 0.35 +
        gamesScore * 0.25 +
        locationBonus;

      const score = Math.max(0, Math.min(100, Math.round(rawWeighted)));

      return {
        candidate,
        score,
        scheduleScore,
        tasteScore,
        gamesScore,
        sharedDays,
        sharedPeriods,
        sharedStyles,
        sharedMechanics,
        sharedGames,
        candidateStylesNormalized: candStyles,
        candidateMechanicsNormalized: candMechanics,
        isCandidateVersatile,
        isMeVersatile,
        sameNeighborhood,
        sameZone,
        candidateZone: candZone,
        hasScheduleMatch,
        hasTasteMatch,
        hasGamesMatch,
      };
    });

  results.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const bSched = b.sharedDays.length * 2 + b.sharedPeriods.length;
    const aSched = a.sharedDays.length * 2 + a.sharedPeriods.length;
    if (bSched !== aSched) return bSched - aSched;
    return b.sharedGames.length - a.sharedGames.length;
  });

  return results;
}

function getManausDayAndPeriod(isoDate: string): {
  day: string | null;
  period: string | null;
} {
  try {
    const date = new Date(isoDate);
    if (Number.isNaN(date.getTime())) return { day: null, period: null };

    const weekdayShort = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Manaus",
      weekday: "short",
    }).format(date);

    const dayMap: Record<string, string> = {
      Mon: "Segunda",
      Tue: "Terça",
      Wed: "Quarta",
      Thu: "Quinta",
      Fri: "Sexta",
      Sat: "Sábado",
      Sun: "Domingo",
    };

    const hourStr = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Manaus",
      hour: "numeric",
      hour12: false,
    }).format(date);
    const hour = Number(hourStr);

    let period: string | null = null;
    if (!Number.isNaN(hour)) {
      if (hour >= 5 && hour < 12) period = "Manhã";
      else if (hour >= 12 && hour < 18) period = "Tarde";
      else if (hour >= 18 && hour <= 23) period = "Noite";
      else period = "Madrugada";
    }

    return {
      day: dayMap[weekdayShort] ?? null,
      period,
    };
  } catch {
    return { day: null, period: null };
  }
}

export function rankTableMatches(
  me: MatchPlayerInput,
  tables: MatchTableInput[]
): TableMatchResult[] {
  const myDays = me.profile.availability_days ?? [];
  const myPeriods = me.profile.availability_periods ?? [];
  const myStyles = uniqueNormalized(
    me.profile.favorite_styles,
    normalizeStyleLabel
  );
  const myProfileMechanics = uniqueNormalized(
    me.profile.favorite_mechanics,
    normalizeMechanicLabel
  );
  const myWantMechanics = extractWantToPlayMechanics(me.games);
  const myAllTastes = Array.from(
    new Set([...myStyles, ...myProfileMechanics, ...myWantMechanics])
  ).filter((item) => item !== VERSATILE_PREFERENCE);

  const isMeVersatile =
    myStyles.includes(VERSATILE_PREFERENCE) ||
    myProfileMechanics.includes(VERSATILE_PREFERENCE);

  const myWantGameIds = new Set(
    me.games.filter((g) => g.wantToPlay).map((g) => g.gameId)
  );
  const myOwnedGameIds = new Set(
    me.games.filter((g) => g.isOwned).map((g) => g.gameId)
  );

  const myNeighborhood = normalizeNeighborhood(me.profile.neighborhood);
  const myZone = getManausZone(myNeighborhood);

  const results: TableMatchResult[] = tables
    .filter((item) => {
      if (item.table.status !== "open") return false;
      if (item.table.host_id === me.profile.id) return false;
      return !isTablePastOrExpired(item.table);
    })
    .map((item) => {
      const { table, games } = item;
      const isDateTbd = isTableDateTbd(table);

      // 1. Mecânicas reais vindas dos jogos da mesa (Ludopedia / catálogo)
      const tableTraitsRaw: string[] = [];
      for (const g of games) {
        for (const mech of g.mechanics ?? []) {
          tableTraitsRaw.push(normalizeMechanicLabel(mech));
        }
      }

      const tableTraits = Array.from(new Set(tableTraitsRaw.filter(Boolean)));
      const hasGameMechanics = tableTraits.length > 0;

      // 2. Horário / Data da Mesa vs Disponibilidade
      let scheduleScore = 20;
      let matchedDay: string | null = null;
      let matchedPeriod: string | null = null;

      if (isDateTbd) {
        scheduleScore = 78;
      } else if (table.scheduled_at) {
        const { day, period } = getManausDayAndPeriod(table.scheduled_at);
        const dayMatches = Boolean(day && myDays.includes(day));
        const periodMatches = Boolean(period && myPeriods.includes(period));

        if (dayMatches) matchedDay = day;
        if (periodMatches) matchedPeriod = period;

        if (dayMatches && periodMatches) {
          scheduleScore = 100;
        } else if (dayMatches) {
          scheduleScore = 68;
        } else if (periodMatches) {
          scheduleScore = 45;
        } else if (myDays.length === 0 && myPeriods.length === 0) {
          scheduleScore = 50;
        } else {
          scheduleScore = 15;
        }
      }

      // Se não foi possível obter mecânicas reais do jogo (ou jogo está em aberto),
      // a compatibilidade considera exclusivamente os horários disponíveis.
      if (!hasGameMechanics) {
        return {
          item,
          score: Math.max(0, Math.min(100, Math.round(scheduleScore))),
          gameMatchScore: 0,
          characteristicsScore: 0,
          scheduleScore,
          matchedWantGames: [],
          matchedOwnedGames: [],
          matchedCharacteristics: [],
          matchedDay,
          matchedPeriod,
          isDateTbd,
          sameNeighborhood: false,
          sameZone: false,
          tableZone: null,
          isMeVersatile: false,
        };
      }

      // 3. Jogo da mesa vs "Quero Jogar" / Coleção (Peso 40%)
      const matchedWantGames = games
        .filter((g) => myWantGameIds.has(g.id))
        .map((g) => g.title);
      const matchedOwnedGames = games
        .filter((g) => !myWantGameIds.has(g.id) && myOwnedGameIds.has(g.id))
        .map((g) => g.title);

      let gameMatchScore = 25;
      if (matchedWantGames.length > 0) {
        gameMatchScore = 100;
      } else if (matchedOwnedGames.length > 0) {
        gameMatchScore = 75;
      }

      // 4. Mecânicas reais em comum (Peso 30%)
      const matchedCharacteristics = tableTraits.filter((t) =>
        myAllTastes.includes(t)
      );

      let characteristicsScore = 25;
      if (isMeVersatile) {
        characteristicsScore = Math.min(
          100,
          85 + matchedCharacteristics.length * 5
        );
      } else if (matchedCharacteristics.length > 0) {
        characteristicsScore = Math.min(
          100,
          55 + matchedCharacteristics.length * 18
        );
      }

      // 5. Proximidade em Manaus
      const isLocationTbd = isTableLocationTbd(table.neighborhood);
      const tableNeighborhood = normalizeNeighborhood(table.neighborhood);
      const tableZone = isLocationTbd ? null : getManausZone(tableNeighborhood);
      const sameNeighborhood =
        !isLocationTbd &&
        myNeighborhood !== "Outros" &&
        myNeighborhood === tableNeighborhood;
      const sameZone = Boolean(myZone && tableZone && myZone === tableZone);
      const locationBonus = sameNeighborhood
        ? 5
        : sameZone || isLocationTbd
          ? 2
          : 0;

      const rawWeighted =
        gameMatchScore * 0.4 +
        characteristicsScore * 0.3 +
        scheduleScore * 0.3 +
        locationBonus;

      const score = Math.max(0, Math.min(100, Math.round(rawWeighted)));

      return {
        item,
        score,
        gameMatchScore,
        characteristicsScore,
        scheduleScore,
        matchedWantGames,
        matchedOwnedGames,
        matchedCharacteristics,
        matchedDay,
        matchedPeriod,
        isDateTbd,
        sameNeighborhood,
        sameZone,
        tableZone,
        isMeVersatile,
      };
    });

  results.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.matchedWantGames.length !== a.matchedWantGames.length) {
      return b.matchedWantGames.length - a.matchedWantGames.length;
    }
    return b.matchedCharacteristics.length - a.matchedCharacteristics.length;
  });

  return results;
}
