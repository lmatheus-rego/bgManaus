import { NextRequest, NextResponse } from "next/server";
import { BUILT_IN_GAMES } from "@/lib/constants/games-seed";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import type { Database, Game } from "@/types/database";

type GameInsert = Database["public"]["Tables"]["games"]["Insert"];

const BGDB_BASE_URL = "https://api.theboardgamedb.com";

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function canonicalGameKey(value: string): string {
  return normalizeText(value)
    .replace(/\([^)]*\)/g, " ")
    .replace(/[:\-–]\s*(o jogo|the game|edicao .*|edition.*)$/i, " ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function gameRichnessScore(game: Game): number {
  let score = 0;
  if (game.source === "ludopedia") score += 40;
  else if (game.source === "bgdb") score += 15;
  if (!game.id.startsWith("pending:")) score += 10;
  if (game.cover_url) score += 8;
  if (game.min_players && game.max_players) score += 3;
  if (game.playtime_minutes) score += 2;
  if (game.weight) score += 1;
  return score;
}

function dedupeGames(list: Game[]): Game[] {
  const bestByKey = new Map<string, Game>();
  const orderedKeys: string[] = [];

  for (const game of list) {
    const key =
      canonicalGameKey(game.title) ||
      canonicalGameKey(game.original_title ?? "") ||
      game.external_id ||
      game.id;

    const existing = bestByKey.get(key);
    if (!existing) {
      bestByKey.set(key, game);
      orderedKeys.push(key);
    } else if (gameRichnessScore(game) > gameRichnessScore(existing)) {
      bestByKey.set(key, game);
    }
  }

  const seenIds = new Set<string>();
  const finalGames: Game[] = [];
  for (const key of orderedKeys) {
    const chosen = bestByKey.get(key);
    if (!chosen || seenIds.has(chosen.id)) continue;
    seenIds.add(chosen.id);
    finalGames.push(chosen);
  }

  return finalGames;
}

function normalizeNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string") {
    const parsed = Number(value.replace(",", "."));
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function clampWeight(value: unknown): number | null {
  const num = normalizeNumber(value);
  if (num === null || num < 1 || num > 5) return null;
  return Number(num.toFixed(2));
}

function positiveInt(value: unknown): number | null {
  const num = normalizeNumber(value);
  if (num === null) return null;
  const rounded = Math.round(num);
  return rounded > 0 ? rounded : null;
}

function resolveBgdbImageUrl(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const trimmed = value.trim();
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }
  if (trimmed.startsWith("/")) {
    return `${BGDB_BASE_URL}${trimmed}`;
  }
  return `${BGDB_BASE_URL}/${trimmed}`;
}

function normalizeMechanics(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (typeof item === "string") return item.trim();
      if (item && typeof item === "object") {
        const obj = item as Record<string, unknown>;
        if (typeof obj.nm_mecanica === "string") return obj.nm_mecanica.trim();
        if (typeof obj.name === "string") return obj.name.trim();
      }
      return "";
    })
    .filter(Boolean);
}

function toPendingGame(seed: GameInsert): Game {
  const ext = seed.external_id ?? `manual:${seed.title}`;
  return {
    id: `pending:${ext}`,
    external_id: ext,
    source: seed.source ?? "manual",
    title: seed.title,
    original_title: seed.original_title ?? null,
    cover_url: seed.cover_url ?? null,
    weight: seed.weight ?? null,
    playtime_minutes: seed.playtime_minutes ?? null,
    min_players: seed.min_players ?? null,
    max_players: seed.max_players ?? null,
    mechanics: seed.mechanics ?? [],
    created_at: new Date().toISOString(),
  };
}

async function fetchFromLudopedia(
  query: string,
  token: string
): Promise<GameInsert[]> {
  try {
    const url = new URL("https://ludopedia.com.br/api/v1/jogos");
    url.searchParams.set("search", query);
    url.searchParams.set("rows", "15");

    const response = await fetch(url.toString(), {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(5500),
      cache: "no-store",
    });

    if (!response.ok) return [];
    const payload = (await response.json()) as {
      jogos?: Array<Record<string, unknown>>;
    };
    const list = Array.isArray(payload.jogos) ? payload.jogos : [];

    return list
      .filter((item) => item.id_jogo && item.nm_jogo)
      .map((item): GameInsert => {
        const title = String(item.nm_jogo).trim();
        const original =
          typeof item.nm_jogo_original === "string" &&
          item.nm_jogo_original.trim()
            ? item.nm_jogo_original.trim()
            : null;
        return {
          external_id: `ludopedia:${String(item.id_jogo)}`,
          source: "ludopedia",
          title,
          original_title: original,
          cover_url:
            typeof item.thumb === "string"
              ? item.thumb
              : typeof item.capa === "string"
                ? item.capa
                : null,
          weight: clampWeight(item.peso ?? item.weight),
          playtime_minutes: positiveInt(item.tempo_jogo ?? item.playtime),
          min_players: positiveInt(item.qt_jogadores_min ?? item.min_players),
          max_players: positiveInt(item.qt_jogadores_max ?? item.max_players),
          mechanics: normalizeMechanics(item.mecanicas),
        };
      });
  } catch {
    return [];
  }
}

async function fetchFromBoardGameDB(query: string): Promise<GameInsert[]> {
  try {
    const url = new URL(`${BGDB_BASE_URL}/v1/search`);
    url.searchParams.set("q", query);
    url.searchParams.set("lang", "pt");

    const response = await fetch(url.toString(), {
      headers: {
        Accept: "application/json",
        "User-Agent": "MesaAbertaManaus/1.0",
      },
      signal: AbortSignal.timeout(5500),
      cache: "no-store",
    });

    if (!response.ok) return [];
    const payload = (await response.json()) as
      | Array<Record<string, unknown>>
      | { data?: Array<Record<string, unknown>>; games?: Array<Record<string, unknown>> };

    const rawList = Array.isArray(payload)
      ? payload
      : Array.isArray(payload.data)
        ? payload.data
        : Array.isArray(payload.games)
          ? payload.games
          : [];

    return rawList
      .filter(
        (item) =>
          (item.id || item.slug) &&
          (item.title_pt || item.name_pt || item.name || item.title)
      )
      .slice(0, 12)
      .map((item): GameInsert => {
        const rawId = String(item.slug ?? item.id);
        const titlePt = String(
          item.title_pt ?? item.name_pt ?? item.name ?? item.title
        ).trim();
        const original =
          typeof item.originalName === "string" && item.originalName.trim()
            ? item.originalName.trim()
            : typeof item.original_title === "string" &&
                item.original_title.trim()
              ? item.original_title.trim()
              : typeof item.name === "string" && item.name.trim() !== titlePt
                ? item.name.trim()
                : null;

        const playersObj =
          item.players && typeof item.players === "object"
            ? (item.players as Record<string, unknown>)
            : null;
        const complexityObj =
          item.complexity && typeof item.complexity === "object"
            ? (item.complexity as Record<string, unknown>)
            : null;
        const playingTimeObj =
          item.playingTime && typeof item.playingTime === "object"
            ? (item.playingTime as Record<string, unknown>)
            : null;

        const coverUrl =
          resolveBgdbImageUrl(item.medium) ??
          resolveBgdbImageUrl(item.thumbnail) ??
          resolveBgdbImageUrl(item.image) ??
          resolveBgdbImageUrl(item.cover_url) ??
          resolveBgdbImageUrl(item.image_url);

        return {
          external_id: `bgdb:${rawId}`,
          source: "bgdb",
          title: titlePt,
          original_title: original,
          cover_url: coverUrl,
          weight: clampWeight(
            complexityObj?.average ?? item.weight ?? item.complexity
          ),
          playtime_minutes: positiveInt(
            playingTimeObj?.max ??
              playingTimeObj?.min ??
              item.playtime_minutes ??
              item.playtime ??
              item.playing_time
          ),
          min_players: positiveInt(playersObj?.min ?? item.min_players),
          max_players: positiveInt(playersObj?.max ?? item.max_players),
          mechanics: normalizeMechanics(item.mechanics),
        };
      });
  } catch {
    return [];
  }
}

async function persistCandidates(
  candidates: GameInsert[],
  writer: Awaited<ReturnType<typeof createClient>> | ReturnType<typeof createAdminClient>
): Promise<Game[]> {
  if (candidates.length === 0) return [];

  const dedupedExternal = Array.from(
    new Map(
      candidates
        .filter((g) => g.external_id)
        .map((g) => [g.external_id as string, g])
    ).values()
  );

  if (dedupedExternal.length === 0) return [];

  if (writer) {
    const { data: upserted } = await writer
      .from("games")
      .upsert(dedupedExternal, { onConflict: "external_id" })
      .select("*");

    if (upserted && upserted.length > 0) {
      return upserted;
    }
  }

  return dedupedExternal.map(toPendingGame);
}

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  const normalizedQuery = normalizeText(query);
  const ludopediaToken = process.env.LUDOPEDIA_ACCESS_TOKEN?.trim() || null;

  const builtInMatches: GameInsert[] =
    query.length < 2
      ? BUILT_IN_GAMES.slice(0, 12).map((g) => ({ ...g }))
      : BUILT_IN_GAMES.filter((g) => {
          const t = normalizeText(g.title);
          const orig = g.original_title ? normalizeText(g.original_title) : "";
          const isDndAlias =
            (normalizedQuery === "d&d" || normalizedQuery === "dnd") &&
            t.includes("dungeons");
          return (
            t.includes(normalizedQuery) ||
            orig.includes(normalizedQuery) ||
            isDndAlias
          );
        }).map((g) => ({ ...g }));

  const hasSupabase = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );

  if (!hasSupabase) {
    if (ludopediaToken && query.length >= 2) {
      const ludoGames = await fetchFromLudopedia(query, ludopediaToken);
      return NextResponse.json({
        games: dedupeGames(ludoGames.map(toPendingGame)).slice(0, 15),
      });
    }
    return NextResponse.json({
      games: dedupeGames(builtInMatches.map(toPendingGame)).slice(0, 15),
    });
  }

  try {
    const supabase = await createClient();
    const admin = createAdminClient();
    const writer = admin ?? supabase;

    // -------------------------------------------------------------------------
    // MODO EXCLUSIVO LUDOPEDIA (quando LUDOPEDIA_ACCESS_TOKEN está configurado)
    // -------------------------------------------------------------------------
    if (ludopediaToken) {
      if (query.length < 2) {
        const { data: ludoCached } = await supabase
          .from("games")
          .select("*")
          .eq("source", "ludopedia")
          .order("created_at", { ascending: false })
          .limit(15);

        const initial =
          ludoCached && ludoCached.length > 0
            ? ludoCached
            : builtInMatches.map(toPendingGame);
        return NextResponse.json({ games: dedupeGames(initial).slice(0, 12) });
      }

      const ludoGames = await fetchFromLudopedia(query, ludopediaToken);
      if (ludoGames.length > 0) {
        const saved = await persistCandidates(ludoGames, writer);
        return NextResponse.json({ games: dedupeGames(saved).slice(0, 15) });
      }

      // Fallback apenas no cache ludopedia do banco se a API falhar
      const safePattern = query.replace(/[%_,()]/g, " ").trim();
      const { data: cachedMatches } = safePattern
        ? await supabase
            .from("games")
            .select("*")
            .eq("source", "ludopedia")
            .or(
              `title.ilike.%${safePattern}%,original_title.ilike.%${safePattern}%`
            )
            .order("title", { ascending: true })
            .limit(15)
        : { data: [] as Game[] };

      return NextResponse.json({
        games: dedupeGames(cachedMatches ?? []).slice(0, 15),
      });
    }

    // -------------------------------------------------------------------------
    // MODO FALLBACK DEDUPLICADO (quando LUDOPEDIA_ACCESS_TOKEN não foi definido)
    // -------------------------------------------------------------------------
    if (query.length < 2) {
      const { data: popularGames } = await supabase
        .from("games")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(20);

      const combined = dedupeGames([
        ...(popularGames ?? []),
        ...builtInMatches.map(toPendingGame),
      ]);
      return NextResponse.json({ games: combined.slice(0, 12) });
    }

    const safePattern = query.replace(/[%_,()]/g, " ").trim();
    const { data: localGames } = safePattern
      ? await supabase
          .from("games")
          .select("*")
          .or(
            `title.ilike.%${safePattern}%,original_title.ilike.%${safePattern}%`
          )
          .order("title", { ascending: true })
          .limit(20)
      : { data: [] as Game[] };

    const bgdbGames = await fetchFromBoardGameDB(query);
    const candidatesToPersist =
      bgdbGames.length > 0 ? bgdbGames : builtInMatches;
    const persisted = await persistCandidates(candidatesToPersist, writer);

    const deduplicated = dedupeGames([...(localGames ?? []), ...persisted]);
    return NextResponse.json({ games: deduplicated.slice(0, 15) });
  } catch {
    return NextResponse.json({
      games: dedupeGames(builtInMatches.map(toPendingGame)).slice(0, 15),
    });
  }
}
