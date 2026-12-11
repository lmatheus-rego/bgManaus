import {
  getManausZone,
  normalizeNeighborhood,
  VERSATILE_PREFERENCE,
} from "@/lib/constants/manaus";
import type { Profile } from "@/types/database";

export interface MatchGameItem {
  gameId: string;
  title: string;
  coverUrl: string | null;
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
  | "both_favorite"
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
  "gestão de recursos": "Estratégia & Recursos",
  "gestao de recursos": "Estratégia & Recursos",
  "seleção de ações": "Estratégia & Recursos",
  "selecao de acoes": "Estratégia & Recursos",
  "tile placement": "Estratégia & Recursos",
  "construção de baralho": "Cartas & Baralho",
  "construcao de baralho": "Cartas & Baralho",
  "draft de cartas": "Cartas & Baralho",
  "gestão de mão": "Cartas & Baralho",
  "gestao de mao": "Cartas & Baralho",
  "vaza / truco": "Cartas & Baralho",
  "controle de área": "Controle de Área",
  "controle de area": "Controle de Área",
  "movimento em grade": "Controle de Área",
  cooperativo: "Cooperativo",
  "dedução social": "Dedução & Blefe",
  "deducao social": "Dedução & Blefe",
  "rolagem de dados": "Dados & Sorte",
  "leilão": "Negociação & Leilão",
  leilao: "Negociação & Leilão",
  "negociação": "Negociação & Leilão",
  negociacao: "Negociação & Leilão",
  "investigação": "Investigação & Narrativa",
  investigacao: "Investigação & Narrativa",
  "narrativa compartilhada": "Investigação & Narrativa",
  "roleplay / interpretação": "Roleplay & RPG",
  "roleplay / interpretacao": "Roleplay & RPG",
  "sistema d20": "Roleplay & RPG",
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

const REASON_PRIORITY: Record<SharedGameReason, number> = {
  they_own_you_want: 5,
  you_own_they_want: 4,
  both_favorite: 3,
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
  const myMechanics = uniqueNormalized(
    me.profile.favorite_mechanics,
    normalizeMechanicLabel
  );
  const isMeVersatile =
    myStyles.includes(VERSATILE_PREFERENCE) ||
    myMechanics.includes(VERSATILE_PREFERENCE);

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
      const candMechanics = uniqueNormalized(
        candidate.profile.favorite_mechanics,
        normalizeMechanicLabel
      );

      const isCandidateVersatile =
        candStyles.includes(VERSATILE_PREFERENCE) ||
        candMechanics.includes(VERSATILE_PREFERENCE);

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

      // 2. Temática & Mecânicas (Peso 35%) — Versátil dá match automático com todos!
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

      // 3. Jogos em comum na Ludoteca (Peso 25%)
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
        } else if (myGame.isFavorite && candGame.isFavorite) {
          reason = "both_favorite";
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
